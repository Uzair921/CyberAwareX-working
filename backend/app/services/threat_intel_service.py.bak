# backend/app/services/threat_intel_service.py
import asyncio
import aiohttp
import feedparser
import re
from datetime import datetime, timedelta
from typing import List, Dict
from email.utils import parsedate_to_datetime
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.threat_intel import ThreatIncident, ThreatFeed

class ThreatIntelService:
    """Fetch REAL threat data from live sources - NO DUMMY DATA"""
    
    # Working RSS feeds only
    RSS_FEEDS = {
        "The Hacker News": "https://feeds.feedburner.com/TheHackersNews",
        "Krebs on Security": "https://krebsonsecurity.com/feed/",
        "Security Week": "https://www.securityweek.com/feed",
        "Dark Reading": "https://www.darkreading.com/rss.xml",
        "BleepingComputer": "https://www.bleepingcomputer.com/feed/",
        "Threatpost": "https://threatpost.com/feed/",
        "Cybersecurity News": "https://cybersecuritynews.com/feed/",
        "CISA Alerts": "https://www.cisa.gov/cybersecurity-advisories/all.xml",
        "SANS ISC": "https://isc.sans.edu/rssfeed_full.xml",
        "Unit 42": "https://unit42.paloaltonetworks.com/feed/",
        "Talos Intelligence": "https://blog.talosintelligence.com/rss/",
        "CrowdStrike": "https://www.crowdstrike.com/blog/feed/",
        "Recorded Future": "https://www.recordedfuture.com/feed",
        "MalwareBytes": "https://www.malwarebytes.com/blog/feed/",
    }
    
    @staticmethod
    async def fetch_rss_feeds() -> List[Dict]:
        """Fetch REAL RSS feeds - NO DUMMY DATA"""
        articles = []
        async with aiohttp.ClientSession() as session:
            for name, url in ThreatIntelService.RSS_FEEDS.items():
                try:
                    async with session.get(url, timeout=15) as response:
                        if response.status == 200:
                            text = await response.text()
                            feed = feedparser.parse(text)
                            for entry in feed.entries[:8]:
                                articles.append({
                                    "title": entry.get("title", ""),
                                    "summary": entry.get("summary", "")[:500],
                                    "link": entry.get("link", ""),
                                    "published": entry.get("published", datetime.now().isoformat()),
                                    "source": name,
                                    "category": "news",
                                })
                except Exception as e:
                    print(f"❌ RSS feed {name} failed: {e}")
        return articles
    
    @staticmethod
    async def fetch_nvd_data() -> List[Dict]:
        """Fetch REAL CVEs from NVD - NO DUMMY DATA"""
        try:
            url = "https://services.nvd.nist.gov/rest/json/cves/2.0?resultsPerPage=50"
            async with aiohttp.ClientSession() as session:
                async with session.get(url, timeout=30) as response:
                    if response.status == 200:
                        data = await response.json()
                        results = []
                        for vuln in data.get("vulnerabilities", []):
                            cve = vuln.get("cve", {})
                            metrics = cve.get("metrics", {})
                            cvss_v3 = metrics.get("cvssMetricV31", [{}])[0].get("cvssData", {})
                            results.append({
                                "title": f"CVE-{cve.get('id', '')}",
                                "description": cve.get("descriptions", [{}])[0].get("value", "")[:1000],
                                "severity": cvss_v3.get("baseSeverity", "medium").lower(),
                                "source": "NVD",
                                "source_url": f"https://nvd.nist.gov/vuln/detail/{cve.get('id')}",
                                "published": cve.get("published"),
                                "indicators": [f"CVSS: {cvss_v3.get('baseScore', 0)}"],
                                "category": "vulnerability",
                            })
                        return results
        except Exception as e:
            print(f"❌ NVD fetch failed: {e}")
        return []
    
    @staticmethod
    async def fetch_abuseipdb_data() -> List[Dict]:
        """Fetch REAL malicious IPs from AbuseIPDB - NO DUMMY DATA"""
        if not settings.ABUSEIPDB_API_KEY:
            return []
        try:
            headers = {"Key": settings.ABUSEIPDB_API_KEY, "Accept": "application/json"}
            url = "https://api.abuseipdb.com/api/v2/blacklist"
            async with aiohttp.ClientSession() as session:
                async with session.get(url, headers=headers, timeout=30) as response:
                    if response.status == 200:
                        data = await response.json()
                        results = []
                        for ip in data.get("data", [])[:20]:
                            score = ip.get("abuseConfidenceScore", 0)
                            results.append({
                                "title": f"Malicious IP: {ip.get('ipAddress')}",
                                "description": f"Abuse score: {score}% - Reported for malicious activities",
                                "severity": "high" if score > 80 else "medium",
                                "source": "AbuseIPDB",
                                "published": datetime.now().isoformat(),
                                "indicators": [f"IP: {ip.get('ipAddress')}", f"Score: {score}%"],
                                "category": "threat_intel",
                            })
                        return results
        except Exception as e:
            print(f"❌ AbuseIPDB fetch failed: {e}")
        return []
    
    @staticmethod
    async def fetch_feodo_tracker() -> List[Dict]:
        """Fetch REAL botnet C2 servers from Feodo Tracker - NO DUMMY DATA"""
        try:
            url = "https://feodotracker.abuse.ch/downloads/ipblocklist.json"
            async with aiohttp.ClientSession() as session:
                async with session.get(url, timeout=30) as response:
                    if response.status == 200:
                        data = await response.json()
                        results = []
                        items = data if isinstance(data, list) else data.get("blocklist", [])
                        for entry in items[:30]:
                            if isinstance(entry, dict):
                                results.append({
                                    "title": f"Botnet C2: {entry.get('ip_address', '')}",
                                    "description": f"Malware: {entry.get('malware', 'Unknown')}",
                                    "severity": "critical",
                                    "source": "Feodo Tracker",
                                    "published": datetime.now().isoformat(),
                                    "indicators": [
                                        f"IP: {entry.get('ip_address', '')}",
                                        f"Malware: {entry.get('malware', 'Unknown')}"
                                    ],
                                    "category": "malware",
                                })
                        return results
        except Exception as e:
            print(f"❌ Feodo Tracker fetch failed: {e}")
        return []
    
    @staticmethod
    async def fetch_openphish() -> List[Dict]:
        """Fetch REAL phishing URLs from OpenPhish - NO DUMMY DATA"""
        try:
            url = "https://openphish.com/feed.txt"
            async with aiohttp.ClientSession() as session:
                async with session.get(url, timeout=30) as response:
                    if response.status == 200:
                        text = await response.text()
                        urls = text.strip().split('\n')
                        results = []
                        for url in urls[:30]:
                            if url.strip():
                                domain = url.split('/')[2] if len(url.split('/')) > 2 else url
                                results.append({
                                    "title": f"Phishing URL: {domain}",
                                    "description": f"Malicious URL detected: {url[:200]}",
                                    "severity": "high",
                                    "source": "OpenPhish",
                                    "published": datetime.now().isoformat(),
                                    "indicators": [f"URL: {url}"],
                                    "category": "phishing",
                                })
                        return results
        except Exception as e:
            print(f"❌ OpenPhish fetch failed: {e}")
        return []
    
    @staticmethod
    async def fetch_urlhaus() -> List[Dict]:
        """Fetch REAL malware URLs from URLhaus - NO DUMMY DATA"""
        try:
            url = "https://urlhaus-api.abuse.ch/v1/urls/recent/"
            async with aiohttp.ClientSession() as session:
                async with session.post(url, data={"limit": "30"}, timeout=30) as response:
                    if response.status == 200:
                        data = await response.json()
                        results = []
                        for entry in data.get("urls", [])[:30]:
                            if isinstance(entry, dict):
                                results.append({
                                    "title": f"Malware URL: {entry.get('host', '')}",
                                    "description": f"Threat: {entry.get('threat', 'Malware')}",
                                    "severity": "high",
                                    "source": "URLhaus",
                                    "published": entry.get("date_added", datetime.now().isoformat()),
                                    "indicators": [f"URL: {entry.get('url', '')}"],
                                    "category": "malware",
                                })
                        return results
        except Exception as e:
            print(f"❌ URLhaus fetch failed: {e}")
        return []
    
    @staticmethod
    async def fetch_threatfox() -> List[Dict]:
        """Fetch REAL IOCs from ThreatFox - NO DUMMY DATA"""
        try:
            url = "https://threatfox-api.abuse.ch/api/v1/"
            payload = {"query": "get_iocs", "days": 1}
            headers = {"Content-Type": "application/json"}
            async with aiohttp.ClientSession() as session:
                async with session.post(url, json=payload, headers=headers, timeout=30) as response:
                    if response.status == 200:
                        data = await response.json()
                        results = []
                        seen = set()
                        for entry in data.get("data", [])[:30]:
                            ioc = entry.get("ioc", "")
                            if ioc in seen or not ioc:
                                continue
                            seen.add(ioc)
                            results.append({
                                "title": f"IOC: {ioc[:30]}",
                                "description": f"Malware: {entry.get('malware', 'Unknown')}",
                                "severity": "high",
                                "source": "ThreatFox",
                                "published": entry.get("first_seen", datetime.now().isoformat()),
                                "indicators": [f"IOC: {ioc}"],
                                "category": "threat_intel",
                            })
                        return results
        except Exception as e:
            print(f"❌ ThreatFox fetch failed: {e}")
        return []
    
    @staticmethod
    async def fetch_all_threat_data(db: Session) -> Dict:
        """Fetch ALL real data from all working sources - NO DUMMY DATA"""
        start_time = datetime.now()
        new_count = {"incidents": 0, "feeds": 0}
        
        # Fetch from all sources
        nvd_results = await ThreatIntelService.fetch_nvd_data()
        abuse_results = await ThreatIntelService.fetch_abuseipdb_data()
        feodo_results = await ThreatIntelService.fetch_feodo_tracker()
        openphish_results = await ThreatIntelService.fetch_openphish()
        urlhaus_results = await ThreatIntelService.fetch_urlhaus()
        threatfox_results = await ThreatIntelService.fetch_threatfox()
        feed_results = await ThreatIntelService.fetch_rss_feeds()
        
        all_incidents = (
            nvd_results + abuse_results + feodo_results +
            openphish_results + urlhaus_results + threatfox_results
        )
        
        # Save incidents
        existing_links = {inc.link for inc in db.query(ThreatFeed).all()}
        
        for incident_data in all_incidents:
            title = incident_data.get("title", "")
            existing = db.query(ThreatIncident).filter(
                ThreatIncident.title == title,
                ThreatIncident.source == incident_data.get("source", "")
            ).first()
            if not existing:
                incident = ThreatIncident(
                    title=title,
                    description=incident_data.get("description", ""),
                    severity=incident_data.get("severity", "medium"),
                    source=incident_data.get("source", "Unknown"),
                    source_url=incident_data.get("source_url", ""),
                    published_date=datetime.now(),
                    status="active",
                    indicators=incident_data.get("indicators", []),
                )
                db.add(incident)
                new_count["incidents"] += 1
        
        # Save feeds
        for article in feed_results:
            link = article.get("link", "")
            if not link or link in existing_links:
                continue
            feed = ThreatFeed(
                title=article.get("title", ""),
                summary=article.get("summary", ""),
                link=link,
                source=article.get("source", "Unknown"),
                category=article.get("category", "news"),
                published_date=datetime.now(),
                is_read=False
            )
            db.add(feed)
            new_count["feeds"] += 1
            existing_links.add(link)
        
        db.commit()
        
        elapsed = (datetime.now() - start_time).total_seconds()
        
        return {
            "new_incidents": new_count["incidents"],
            "new_feeds": new_count["feeds"],
            "total_incidents": db.query(ThreatIncident).count(),
            "total_feeds": db.query(ThreatFeed).count(),
            "sources_used": ["NVD", "AbuseIPDB", "Feodo Tracker", "OpenPhish", "URLhaus", "ThreatFox"] + list(ThreatIntelService.RSS_FEEDS.keys()),
            "elapsed_seconds": round(elapsed, 2),
        }
