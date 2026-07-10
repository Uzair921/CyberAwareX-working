import asyncio
import aiohttp
import feedparser
import re
import json
import ssl
from datetime import datetime, timedelta
from typing import List, Dict, Optional
from email.utils import parsedate_to_datetime
from sqlalchemy.orm import Session
from tenacity import retry, stop_after_attempt, wait_exponential

from app.models.threat_intel import ThreatIncident, ThreatFeed
from app.core.config import settings

# ============================================
# LOGGING
# ============================================
import logging
logger = logging.getLogger(__name__)

# ============================================
# SSL CONTEXT
# ============================================
PROBLEMATIC_FEEDS = [
    "https://feeds.feedburner.com/TheHackersNews",
    "https://isc.sans.edu/rssfeed_full.xml",
]

def _make_ssl_context(allow_permissive: bool = False) -> ssl.SSLContext:
    if allow_permissive:
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        return ctx
    return ssl.create_default_context()

def _safe_connector(permissive: bool = False) -> aiohttp.TCPConnector:
    return aiohttp.TCPConnector(ssl=_make_ssl_context(permissive))

# ============================================
# RATE LIMITER
# ============================================
class RateLimiter:
    def __init__(self, max_concurrent: int = 5, per_second: Optional[int] = None):
        self.semaphore = asyncio.Semaphore(max_concurrent)
        self.per_second = per_second
        self._last_request_time = datetime.now() - timedelta(seconds=1)
    
    async def __aenter__(self):
        await self.semaphore.acquire()
        if self.per_second:
            elapsed = (datetime.now() - self._last_request_time).total_seconds()
            if elapsed < 1.0 / self.per_second:
                wait_time = (1.0 / self.per_second) - elapsed
                await asyncio.sleep(wait_time)
            self._last_request_time = datetime.now()
        return self
    
    async def __aexit__(self, *args):
        self.semaphore.release()

# ============================================
# THREAT INTEL SERVICE
# ============================================
class ThreatIntelService:
    
    RSS_FEEDS = {
        "The Hacker News": "https://feeds.feedburner.com/TheHackersNews",
        "Krebs on Security": "https://krebsonsecurity.com/feed/",
        "Security Week": "https://www.securityweek.com/feed",
        "Dark Reading": "https://www.darkreading.com/rss.xml",
        "BleepingComputer": "https://www.bleepingcomputer.com/feed/",
        "Threatpost": "https://threatpost.com/feed/",
        "Cybersecurity News": "https://cybersecuritynews.com/feed/",
        "Infosecurity Mag": "https://www.infosecurity-magazine.com/rss/news/",
        "Security Boulevard": "https://securityboulevard.com/feed/",
        "Help Net Security": "https://www.helpnetsecurity.com/feed/",
        "CyberScoop": "https://www.cyberscoop.com/feed/",
        "CISA Alerts": "https://www.cisa.gov/cybersecurity-advisories/all.xml",
        "SANS ISC": "https://isc.sans.edu/rssfeed_full.xml",
        "US-CERT": "https://www.cisa.gov/uscert/ncas/all.xml",
        "NCSC UK": "https://www.ncsc.gov.uk/api/1/services/v1/report-rss-feed.xml",
        "Australian CERT": "https://www.cyber.gov.au/about-us/view-all-content/alerts-and-advisories/rss.xml",
        "Exploit-DB": "http://www.exploit-db.com/rss.xml",
        "Packet Storm": "https://rss.packetstormsecurity.com/files/",
        "Unit 42 Palo Alto": "https://unit42.paloaltonetworks.com/feed/",
        "Talos Intelligence": "https://blog.talosintelligence.com/rss/",
        "Google Project Zero": "https://googleprojectzero.blogspot.com/feeds/posts/default",
        "CrowdStrike Blog": "https://www.crowdstrike.com/blog/feed/",
        "Recorded Future": "https://www.recordedfuture.com/feed",
        "MalwareBytes Labs": "https://www.malwarebytes.com/blog/feed/",
        "Full Disclosure": "https://seclists.org/fulldisclosure/atom.xml",
        "Any.run Blog": "https://any.run/blog/feed.xml",
    }

    GREYNOISE_API = "https://api.greynoise.io/v2/experimental/gnql"
    THREATFOX_API = "https://threatfox-api.abuse.ch/api/v1/"
    BAZAAR_API = "https://mb-api.abuse.ch/api/v1/"
    URLHAUS_API = "https://urlhaus-api.abuse.ch/v1/"
    FEODO_API = "https://feodotracker.abuse.ch/downloads/ipblocklist.json"
    SSLBL_API = "https://sslbl.abuse.ch/blacklist/sslipbl.json"
    RANSOMWATCH_API = "https://ransomwatch.telemetry.ltd/v2/posts"
    RANSOMLOOK_API = "https://www.ransomlook.io/api/recent"
    OPENPHISH_URL = "https://openphish.com/feed.txt"

    @staticmethod
    def parse_date(date_string):
        if not date_string:
            return datetime.now()
        try:
            return datetime.fromisoformat(date_string.replace('Z', '+00:00'))
        except:
            pass
        try:
            return parsedate_to_datetime(date_string)
        except:
            pass
        return datetime.now()

    @staticmethod
    def sanitize_text(text: str, max_length: int = 1000) -> str:
        if not text:
            return ""
        import html
        text = html.escape(text[:max_length])
        return ''.join(ch for ch in text if ord(ch) >= 32 or ch in '\n\r\t')

    @staticmethod
    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=10))
    async def _fetch_json(session, url, method="GET", headers=None, data=None, json_data=None, timeout=30):
        timeout_obj = aiohttp.ClientTimeout(total=timeout)
        async with RateLimiter(max_concurrent=3, per_second=2):
            async with session.request(
                method=method, url=url, headers=headers, data=data, json=json_data, timeout=timeout_obj
            ) as response:
                if response.status != 200:
                    response.raise_for_status()
                return await response.json()

    # ============================================
    # FETCH FUNCTIONS (simplified for this fix)
    # ============================================
    
    @staticmethod
    async def fetch_rss_feeds() -> List[Dict]:
        articles = []
        try:
            logger.info(f"📡 Fetching {len(ThreatIntelService.RSS_FEEDS)} RSS feeds...")
            async with aiohttp.ClientSession() as session:
                for name, url in ThreatIntelService.RSS_FEEDS.items():
                    try:
                        if url in PROBLEMATIC_FEEDS:
                            connector = _safe_connector(True)
                            async with aiohttp.ClientSession(connector=connector) as perm_session:
                                async with RateLimiter(max_concurrent=2, per_second=1):
                                    async with perm_session.get(url, timeout=aiohttp.ClientTimeout(total=15)) as response:
                                        if response.status == 200:
                                            text = await response.text()
                                            feed = feedparser.parse(text)
                                            for entry in feed.entries[:8]:
                                                articles.append({
                                                    "title": ThreatIntelService.sanitize_text(entry.get("title", ""), 200),
                                                    "summary": ThreatIntelService.sanitize_text(entry.get("summary", ""), 500),
                                                    "link": entry.get("link", ""),
                                                    "published": entry.get("published", datetime.now().isoformat()),
                                                    "source": name,
                                                    "category": "news",
                                                })
                        else:
                            async with RateLimiter(max_concurrent=2, per_second=1):
                                async with session.get(url, timeout=aiohttp.ClientTimeout(total=15)) as response:
                                    if response.status == 200:
                                        text = await response.text()
                                        feed = feedparser.parse(text)
                                        for entry in feed.entries[:8]:
                                            articles.append({
                                                "title": ThreatIntelService.sanitize_text(entry.get("title", ""), 200),
                                                "summary": ThreatIntelService.sanitize_text(entry.get("summary", ""), 500),
                                                "link": entry.get("link", ""),
                                                "published": entry.get("published", datetime.now().isoformat()),
                                                "source": name,
                                                "category": "news",
                                            })
                    except Exception as e:
                        logger.warning(f"RSS feed {name} failed: {e}")
            logger.info(f"✅ RSS feeds: {len(articles)} articles fetched")
        except Exception as e:
            logger.error(f"❌ RSS feeds fetch failed: {e}")
        return articles

    @staticmethod
    async def fetch_all_threat_data(db: Session) -> Dict:
        logger.info("🚀 Starting threat data fetch from sources...")
        start_time = datetime.now()

        existing_feed_links = {link[0] for link in db.query(ThreatFeed.link).all()}
        new_feeds_batch = []

        feed_results = await ThreatIntelService.fetch_rss_feeds()

        for item in feed_results:
            link = (item.get("link") or "").strip()
            if not link or link in existing_feed_links:
                continue
            if link in {feed.link for feed in new_feeds_batch}:
                continue

            new_feeds_batch.append(ThreatFeed(
                title=item.get("title", ""),
                summary=item.get("summary", ""),
                link=link,
                source=item.get("source", "Unknown"),
                category=item.get("category", "news"),
                published_date=ThreatIntelService.parse_date(item.get("published")),
                is_read=False,
            ))
            existing_feed_links.add(link)

        if new_feeds_batch:
            db.bulk_save_objects(new_feeds_batch)
            logger.info(f"✅ Bulk inserted {len(new_feeds_batch)} new feeds")

        db.commit()
        elapsed = (datetime.now() - start_time).total_seconds()

        return {
            "new_incidents": 0,
            "new_feeds": len(new_feeds_batch),
            "total_incidents": db.query(ThreatIncident).count(),
            "total_feeds": db.query(ThreatFeed).count(),
            "sources_used": list(ThreatIntelService.RSS_FEEDS.keys()),
            "elapsed_seconds": round(elapsed, 2),
        }

    # ============================================
    # OSINT - IP Lookup
    # ============================================
    @staticmethod
    async def lookup_ip(ip: str) -> Dict:
        result = {"ip": ip, "timestamp": datetime.now().isoformat()}

        async with aiohttp.ClientSession() as session:
            # AbuseIPDB
            if settings.ABUSEIPDB_API_KEY:
                try:
                    headers = {"Key": settings.ABUSEIPDB_API_KEY, "Accept": "application/json"}
                    data = await ThreatIntelService._fetch_json(
                        session,
                        f"https://api.abuseipdb.com/api/v2/check?ipAddress={ip}&maxAgeInDays=90&verbose",
                        headers=headers,
                        timeout=15
                    )
                    d = data.get("data", {})
                    result["abuseipdb"] = {
                        "abuse_score": d.get("abuseConfidenceScore"),
                        "country": d.get("countryCode"),
                        "isp": d.get("isp"),
                        "total_reports": d.get("totalReports"),
                    }
                except Exception as e:
                    result["abuseipdb"] = {"error": str(e)}

            # IPInfo
            if settings.IPINFO_API_KEY:
                try:
                    data = await ThreatIntelService._fetch_json(
                        session,
                        f"https://ipinfo.io/{ip}/json?token={settings.IPINFO_API_KEY}",
                        timeout=15
                    )
                    result["ipinfo"] = {
                        "country": data.get("country"),
                        "region": data.get("region"),
                        "city": data.get("city"),
                        "org": data.get("org"),
                    }
                except Exception as e:
                    result["ipinfo"] = {"error": str(e)}

            # GreyNoise
            if settings.GREYNOISE_API_KEY:
                try:
                    headers = {"key": settings.GREYNOISE_API_KEY}
                    data = await ThreatIntelService._fetch_json(
                        session,
                        f"https://api.greynoise.io/v3/community/{ip}",
                        headers=headers,
                        timeout=15
                    )
                    result["greynoise"] = {
                        "noise": data.get("noise"),
                        "classification": data.get("classification"),
                        "name": data.get("name"),
                    }
                except Exception as e:
                    result["greynoise"] = {"error": str(e)}

            # CriminalIP (optional)
            if settings.CRIMINALIP_API_KEY:
                try:
                    headers = {"x-api-key": settings.CRIMINALIP_API_KEY}
                    data = await ThreatIntelService._fetch_json(
                        session,
                        f"https://api.criminalip.io/v1/ip/{ip}",
                        headers=headers,
                        timeout=15
                    )
                    result["criminalip"] = {
                        "threat_score": data.get("threat_score"),
                        "category": data.get("category"),
                    }
                except Exception as e:
                    result["criminalip"] = {"error": str(e)}

        # Threat score
        abuse_score = result.get("abuseipdb", {}).get("abuse_score", 0) or 0
        classification = result.get("greynoise", {}).get("classification", "")
        criminal_score = result.get("criminalip", {}).get("threat_score", 0) or 0
        
        threat_score = abuse_score + (30 if classification == "malicious" else 0) + criminal_score
        threat_score = min(threat_score, 100)

        verdict = "malicious" if threat_score >= 70 else "suspicious" if threat_score >= 30 else "clean"
        result["threat_score"] = threat_score
        result["verdict"] = verdict

        return result

    # ============================================
    # OSINT - Domain Lookup
    # ============================================
    @staticmethod
    async def lookup_domain(domain: str) -> Dict:
        result = {"domain": domain, "timestamp": datetime.now().isoformat()}

        async with aiohttp.ClientSession() as session:
            # VirusTotal
            if settings.VIRUSTOTAL_API_KEY:
                try:
                    headers = {"x-apikey": settings.VIRUSTOTAL_API_KEY}
                    data = await ThreatIntelService._fetch_json(
                        session,
                        f"https://www.virustotal.com/api/v3/domains/{domain}",
                        headers=headers,
                        timeout=15
                    )
                    attrs = data.get("data", {}).get("attributes", {})
                    last_stats = attrs.get("last_analysis_stats", {})
                    result["virustotal"] = {
                        "malicious": last_stats.get("malicious", 0),
                        "suspicious": last_stats.get("suspicious", 0),
                        "harmless": last_stats.get("harmless", 0),
                        "registrar": attrs.get("registrar"),
                    }
                except Exception as e:
                    result["virustotal"] = {"error": str(e)}

            # URLScan
            if settings.URLSCAN_API_KEY:
                try:
                    headers = {"API-Key": settings.URLSCAN_API_KEY}
                    data = await ThreatIntelService._fetch_json(
                        session,
                        f"https://urlscan.io/api/v1/search/?q=domain:{domain}&size=5",
                        headers=headers,
                        timeout=15
                    )
                    result["urlscan"] = {
                        "total_scans": data.get("total", 0),
                    }
                except Exception as e:
                    result["urlscan"] = {"error": str(e)}

        vt = result.get("virustotal", {})
        malicious = vt.get("malicious", 0) or 0
        verdict = "malicious" if malicious >= 3 else "suspicious" if malicious >= 1 else "clean"
        result["verdict"] = verdict

        return result

    # ============================================
    # OSINT - Bulk IOC Lookup
    # ============================================
    @staticmethod
    async def bulk_ioc_lookup(iocs: List[str]) -> Dict:
        results = []
        async with aiohttp.ClientSession() as session:
            for ioc in iocs:
                try:
                    if settings.ABUSE_CH_API_KEY:
                        payload = {"query": "search_ioc", "search_term": ioc}
                        headers = {"API-KEY": settings.ABUSE_CH_API_KEY}
                        data = await ThreatIntelService._fetch_json(
                            session,
                            ThreatIntelService.THREATFOX_API,
                            method="POST",
                            headers=headers,
                            json_data=payload,
                            timeout=15
                        )
                        if data.get("query_status") == "ok":
                            matches = data.get("data", [])
                            results.append({
                                "ioc": ioc,
                                "found": True,
                                "matches": len(matches),
                                "malware_families": list(set(m.get("malware") for m in matches)),
                                "confidence": max((m.get("confidence_level", 0) for m in matches), default=0),
                            })
                            continue
                    results.append({"ioc": ioc, "found": False})
                except Exception as e:
                    results.append({"ioc": ioc, "found": False, "error": str(e)})

        return {"results": results, "total": len(results)}
