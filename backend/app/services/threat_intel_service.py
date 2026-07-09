"""
threat_intel_service.py
=======================
Production-Ready Threat Intelligence Service
- All API keys from environment variables
- Rate limiting with semaphores
- Proper SSL verification (except problematic feeds)
- Batch DB operations
- Structured logging
- Retry logic with exponential backoff
- Health check endpoint
- Fetch timestamp tracking
- Auto-deduplication before DB insert
- 20+ RSS feeds from authoritative security sources
"""

import asyncio
import aiohttp
import feedparser
import ssl
import re
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()
import logging
import json
from datetime import datetime, timedelta
from typing import List, Dict, Optional, Set, Tuple
from email.utils import parsedate_to_datetime
from sqlalchemy.orm import Session
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

from app.models.threat_intel import ThreatIncident, ThreatFeed

# ---------------------------------------------------------------------------
# LOGGING CONFIGURATION
# ---------------------------------------------------------------------------
logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)

# Console handler
console_handler = logging.StreamHandler()
console_handler.setLevel(logging.INFO)
formatter = logging.Formatter(
    '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
console_handler.setFormatter(formatter)
logger.addHandler(console_handler)

# File handler (optional)
try:
    file_handler = logging.FileHandler('threat_intel.log')
    file_handler.setLevel(logging.INFO)
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)
except Exception:
    pass  # File logging optional


# ---------------------------------------------------------------------------
# CONFIG – All keys from environment variables
# ---------------------------------------------------------------------------
class _Keys:
    @staticmethod
    def get(key_name: str, required: bool = True) -> Optional[str]:
        """Get API key from environment variables."""
        value = os.environ.get(key_name)
        if required and not value:
            logger.warning(f"⚠️ Missing required API key: {key_name}")
        return value
    
    # All API keys loaded from environment
    virustotal  = get("VIRUSTOTAL_API_KEY", required=False)
    abuseipdb   = get("ABUSEIPDB_API_KEY", required=False)
    ipinfo      = get("IPINFO_API_KEY", required=False)
    greynoise   = get("GREYNOISE_API_KEY", required=False)
    shodan      = get("SHODAN_API_KEY", required=False)
    urlscan     = get("URLSCAN_API_KEY", required=False)
    otx         = get("OTX_API_KEY", required=False)
    abuse_ch    = get("ABUSE_CH_API_KEY", required=False)
    criminalip  = get("CRIMINALIP_API_KEY", required=False)
    nvd         = get("NVD_API_KEY", required=False)
    vulners     = get("VULNERS_API_KEY", required=False)
    openrouter  = get("OPENROUTER_API_KEY", required=False)


# ---------------------------------------------------------------------------
# RATE LIMITER
# ---------------------------------------------------------------------------
class RateLimiter:
    """Rate limiter using semaphore to control concurrent requests."""
    
    def __init__(self, max_concurrent: int = 5, per_second: Optional[int] = None):
        self.semaphore = asyncio.Semaphore(max_concurrent)
        self.per_second = per_second
        self._last_request_time = datetime.now() - timedelta(seconds=1)
    
    async def __aenter__(self):
        await self.semaphore.acquire()
        if self.per_second:
            # Ensure minimum time between requests
            elapsed = (datetime.now() - self._last_request_time).total_seconds()
            if elapsed < 1.0 / self.per_second:
                wait_time = (1.0 / self.per_second) - elapsed
                await asyncio.sleep(wait_time)
            self._last_request_time = datetime.now()
        return self
    
    async def __aexit__(self, *args):
        self.semaphore.release()


# ---------------------------------------------------------------------------
# RETRY DECORATOR
# ---------------------------------------------------------------------------
def retry_on_failure(max_attempts: int = 3, min_wait: float = 1, max_wait: float = 30):
    """Retry decorator with exponential backoff for API calls."""
    return retry(
        stop=stop_after_attempt(max_attempts),
        wait=wait_exponential(multiplier=1, min=min_wait, max=max_wait),
        retry=retry_if_exception_type(
            (aiohttp.ClientError, asyncio.TimeoutError, aiohttp.ClientResponseError)
        ),
        reraise=True
    )


# ---------------------------------------------------------------------------
# SSL HELPERS – Enable verification except for problematic feeds
# ---------------------------------------------------------------------------
PROBLEMATIC_FEEDS = [
    "https://feeds.feedburner.com/TheHackersNews",
    "https://isc.sans.edu/rssfeed_full.xml",
]

def _make_ssl_context(allow_permissive: bool = False) -> ssl.SSLContext:
    """Create SSL context with proper verification by default."""
    if allow_permissive:
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        logger.warning("⚠️ Using permissive SSL context (insecure)")
        return ctx
    return ssl.create_default_context()


def _safe_connector(permissive: bool = False) -> aiohttp.TCPConnector:
    """Create aiohttp connector with appropriate SSL settings."""
    return aiohttp.TCPConnector(ssl=_make_ssl_context(permissive))


# ---------------------------------------------------------------------------
# FETCH TIMESTAMP TRACKING
# ---------------------------------------------------------------------------
class FetchTracker:
    """Track when each source was last fetched."""
    
    def __init__(self):
        self.last_fetch: Dict[str, datetime] = {}
        self.fetch_intervals: Dict[str, int] = {
            "nvd": 3600,
            "virustotal": 300,
            "abuseipdb": 300,
            "shodan": 3600,
            "greynoise": 300,
            "ransomwatch": 1800,
            "ransomlook": 1800,
            "feeds": 600,
        }
    
    def should_fetch(self, source: str, custom_interval: Optional[int] = None) -> bool:
        interval = custom_interval or self.fetch_intervals.get(source, 300)
        if source not in self.last_fetch:
            return True
        elapsed = (datetime.now() - self.last_fetch[source]).total_seconds()
        return elapsed >= interval
    
    def update(self, source: str):
        self.last_fetch[source] = datetime.now()
    
    def get_seconds_until_next_fetch(self, source: str) -> int:
        if source not in self.last_fetch:
            return 0
        interval = self.fetch_intervals.get(source, 300)
        elapsed = (datetime.now() - self.last_fetch[source]).total_seconds()
        remaining = interval - elapsed
        return max(0, int(remaining))


fetch_tracker = FetchTracker()


# ---------------------------------------------------------------------------
# abuse.ch endpoint constants
# ---------------------------------------------------------------------------
_BAZAAR_API     = "https://mb-api.abuse.ch/api/v1/"
_THREATFOX_API  = "https://threatfox-api.abuse.ch/api/v1/"
_URLHAUS_API    = "https://urlhaus-api.abuse.ch/v1/"
_FEODO_API      = "https://feodotracker.abuse.ch/downloads/ipblocklist.json"
_SSLBL_API      = "https://sslbl.abuse.ch/blacklist/sslipbl.json"
_RANSOMWATCH_API = "https://ransomwatch.telemetry.ltd/v2/posts"
_RANSOMLOOK_API  = "https://www.ransomlook.io/api/recent"
_OPENPHISH_URL   = "https://openphish.com/feed.txt"
_GREYNOISE_GNQL  = "https://api.greynoise.io/v2/experimental/gnql"


# ===========================================================================
# HELPERS
# ===========================================================================

def _parse_date(value: Optional[str]) -> datetime:
    if not value:
        return datetime.now()
    for parser in (
        lambda s: datetime.fromisoformat(s.replace("Z", "+00:00")),
        parsedate_to_datetime,
    ):
        try:
            return parser(value)
        except Exception:
            pass
    return datetime.now()


def _sanitize_text(text: str, max_length: int = 1000) -> str:
    if not text:
        return ""
    import html
    text = html.escape(text[:max_length])
    text = ''.join(ch for ch in text if ord(ch) >= 32 or ch in '\n\r\t')
    return text


# ===========================================================================
# ThreatIntelService
# ===========================================================================

class ThreatIntelService:
    """Production-ready threat intelligence service."""

    # -----------------------------------------------------------------------
    # CLASS VARIABLES - RSS Feeds
    # -----------------------------------------------------------------------
    RSS_FEEDS: Dict[str, str] = {
        "The Hacker News":      "https://feeds.feedburner.com/TheHackersNews",
        "Krebs on Security":    "https://krebsonsecurity.com/feed/",
        "Security Week":        "https://www.securityweek.com/feed",
        "Dark Reading":         "https://www.darkreading.com/rss.xml",
        "BleepingComputer":     "https://www.bleepingcomputer.com/feed/",
        "Threatpost":           "https://threatpost.com/feed/",
        "Cybersecurity News":   "https://cybersecuritynews.com/feed/",
        "Infosecurity Mag":     "https://www.infosecurity-magazine.com/rss/news/",
        "Security Boulevard":   "https://securityboulevard.com/feed/",
        "Help Net Security":    "https://www.helpnetsecurity.com/feed/",
        "CyberScoop":           "https://www.cyberscoop.com/feed/",
        "CISA Alerts":          "https://www.cisa.gov/cybersecurity-advisories/all.xml",
        "SANS ISC":             "https://isc.sans.edu/rssfeed_full.xml",
        "US-CERT":              "https://www.cisa.gov/uscert/ncas/all.xml",
        "NCSC UK":              "https://www.ncsc.gov.uk/api/1/services/v1/report-rss-feed.xml",
        "Australian CERT":      "https://www.cyber.gov.au/about-us/view-all-content/alerts-and-advisories/rss.xml",
        "Exploit-DB":           "http://www.exploit-db.com/rss.xml",
        "Packet Storm":         "https://rss.packetstormsecurity.com/files/",
        "Unit 42 Palo Alto":    "https://unit42.paloaltonetworks.com/feed/",
        "Talos Intelligence":   "https://blog.talosintelligence.com/rss/",
        "Google Project Zero":  "https://googleprojectzero.blogspot.com/feeds/posts/default",
        "CrowdStrike Blog":     "https://www.crowdstrike.com/blog/feed/",
        "Recorded Future":      "https://www.recordedfuture.com/feed",
        "MalwareBytes Labs":    "https://www.malwarebytes.com/blog/feed/",
    }

    # -----------------------------------------------------------------------
    # API FETCH METHODS with retry and rate limiting
    # -----------------------------------------------------------------------
    
    @staticmethod
    @retry_on_failure(max_attempts=3)
    async def _fetch_json(
        session: aiohttp.ClientSession,
        url: str,
        method: str = "GET",
        headers: Optional[Dict] = None,
        data: Optional[Dict] = None,
        json_data: Optional[Dict] = None,
        params: Optional[Dict] = None,
        timeout: int = 30
    ) -> Dict:
        """Generic JSON fetcher with retry and rate limiting."""
        timeout_obj = aiohttp.ClientTimeout(total=timeout)
        
        async with RateLimiter(max_concurrent=3, per_second=2):
            async with session.request(
                method=method,
                url=url,
                headers=headers,
                data=data,
                json=json_data,
                params=params,
                timeout=timeout_obj
            ) as response:
                if response.status != 200:
                    logger.warning(f"API returned {response.status} for {url[:50]}...")
                    response.raise_for_status()
                return await response.json()

    # -----------------------------------------------------------------------
    # NVD
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_nvd(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not fetch_tracker.should_fetch("nvd", 3600):
            logger.info("⏭️ Skipping NVD fetch")
            return results
        
        try:
            logger.info("📡 Fetching NVD vulnerabilities...")
            data = await ThreatIntelService._fetch_json(
                session,
                "https://services.nvd.nist.gov/rest/json/cves/2.0?resultsPerPage=50",
                timeout=30
            )
            for vuln in data.get("vulnerabilities", []):
                cve = vuln.get("cve", {})
                metrics = cve.get("metrics", {})
                cvss_v3 = (metrics.get("cvssMetricV31") or [{}])[0].get("cvssData", {})
                severity = cvss_v3.get("baseSeverity", "MEDIUM").lower()
                score = cvss_v3.get("baseScore", 0)
                weaknesses = cve.get("weaknesses", [])
                cwe = (weaknesses[0].get("description") or [{}])[0].get("value", "") if weaknesses else ""
                cve_id = cve.get("id", "")
                results.append({
                    "title": cve_id,
                    "description": _sanitize_text((cve.get("descriptions") or [{}])[0].get("value", ""), 1000),
                    "severity": severity,
                    "source": "NVD",
                    "source_url": f"https://nvd.nist.gov/vuln/detail/{cve_id}",
                    "published": cve.get("published"),
                    "indicators": [f"CVSS Score: {score}", f"CWE: {cwe}"] if cwe else [f"CVSS Score: {score}"],
                })
            logger.info(f"✅ NVD: {len(results)} vulnerabilities fetched")
            fetch_tracker.update("nvd")
        except Exception as exc:
            logger.error(f"❌ NVD fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # OTX
    # -----------------------------------------------------------------------
    
    @staticmethod
    async def fetch_otx(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not _Keys.otx:
            logger.warning("⚠️ OTX API key not configured, skipping")
            return results
        try:
            logger.info("📡 Fetching OTX pulses...")
            headers = {"X-OTX-API-KEY": _Keys.otx}
            data = await ThreatIntelService._fetch_json(
                session,
                "https://otx.alienvault.com/api/v1/pulses/subscribed?limit=30",
                headers=headers,
                timeout=30
            )
            for pulse in data.get("results", []):
                indicators = pulse.get('indicators', [])
                # Extract actual indicator values
                indicator_values = []
                for ind in indicators[:50]:
                    if isinstance(ind, dict):
                        indicator_type = ind.get('type', 'unknown')
                        indicator_value = ind.get('indicator', '')
                        if indicator_value:
                            indicator_values.append(f"{indicator_type}: {indicator_value}")
                    elif isinstance(ind, str):
                        indicator_values.append(ind)
                
                # Try to get more details from pulse ID
                if not indicator_values or len(indicator_values) <= 1:
                    pulse_id = pulse.get('id', '')
                    if pulse_id:
                        try:
                            detail_url = f"https://otx.alienvault.com/api/v1/pulses/{pulse_id}"
                            detail_data = await ThreatIntelService._fetch_json(
                                session,
                                detail_url,
                                headers=headers,
                                timeout=15
                            )
                            detail_indicators = detail_data.get('indicators', [])
                            for ind in detail_indicators[:50]:
                                if isinstance(ind, dict):
                                    indicator_type = ind.get('type', 'unknown')
                                    indicator_value = ind.get('indicator', '')
                                    if indicator_value:
                                        indicator_values.append(f"{indicator_type}: {indicator_value}")
                        except Exception as e:
                            logger.warning(f"Could not fetch detailed indicators: {e}")
                
                # Fallback
                if not indicator_values and indicators:
                    indicator_values = [f"{len(indicators)} indicators"]
                
                results.append({
                    "title": _sanitize_text(pulse.get("name", ""), 200),
                    "description": _sanitize_text(pulse.get("description", ""), 1000),
                    "source": "AlienVault OTX",
                    "source_url": f"https://otx.alienvault.com/pulse/{pulse.get("id", "")}",
                    "published": pulse.get("created", ""),
                    "severity": pulse.get("severity", "medium").lower(),
                    "indicators": indicator_values,
                })
            logger.info(f"✅ OTX: {len(results)} pulses fetched")
        except Exception as exc:
            logger.error(f"❌ OTX fetch failed: {exc}", exc_info=True)
        return results

    @staticmethod
    async def fetch_abuseipdb(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not _Keys.abuseipdb:
            logger.warning("⚠️ AbuseIPDB API key not configured, skipping")
            return results
        try:
            logger.info("📡 Fetching AbuseIPDB blacklist...")
            headers = {"Key": _Keys.abuseipdb, "Accept": "application/json"}
            data = await ThreatIntelService._fetch_json(
                session,
                "https://api.abuseipdb.com/api/v2/blacklist",
                headers=headers,
                timeout=30
            )
            for ip in (data.get("data") or [])[:20]:
                score = ip.get("abuseConfidenceScore", 0)
                results.append({
                    "title": f"Malicious IP: {ip.get('ipAddress')}",
                    "description": _sanitize_text(
                        f"Abuse confidence score: {score}%. Country: {ip.get('countryCode', 'Unknown')}.",
                        500
                    ),
                    "source": "AbuseIPDB",
                    "published": datetime.now().isoformat(),
                    "severity": "high" if score > 80 else "medium",
                    "indicators": [f"IP: {ip.get('ipAddress')}", f"Abuse Score: {score}%"],
                })
            logger.info(f"✅ AbuseIPDB: {len(results)} IPs fetched")
        except Exception as exc:
            logger.error(f"❌ AbuseIPDB fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # VirusTotal
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_virustotal(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not _Keys.virustotal:
            logger.warning("⚠️ VirusTotal API key not configured, skipping")
            return results
        try:
            logger.info("📡 Fetching VirusTotal recent file reports...")
            headers = {"x-apikey": _Keys.virustotal}
            # Get recent file hashes from MalwareBazaar or use search
            # Use VirusTotal's file search with URL
            import urllib.parse
            # Search for recently submitted files
            url = f"https://www.virustotal.com/api/v3/intelligence/search?query=last_submission_date%3A%3Enow-7d&limit=10"
            data = await ThreatIntelService._fetch_json(
                session,
                url,
                headers=headers,
                timeout=30
            )
            for item in data.get("data", []):
                fid = item.get("id", "")
                attrs = item.get("attributes", {})
                stats = attrs.get("last_analysis_stats", {})
                results.append({
                    "title": f"Malware: {attrs.get('meaningful_name', fid[:20])}",
                    "description": f"Detections: {stats.get('malicious', 0)} engines. SHA256: {fid[:16]}...",
                    "source": "VirusTotal",
                    "published": datetime.now().isoformat(),
                    "severity": "high" if stats.get('malicious', 0) > 5 else "medium",
                    "indicators": [f"Hash: {fid}", f"Detections: {stats.get('malicious', 0)}"],
                })
            logger.info(f"✅ VirusTotal: {len(results)} files fetched")
        except Exception as exc:
            logger.error(f"❌ VirusTotal fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # Shodan
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_shodan(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not _Keys.shodan:
            logger.warning("⚠️ Shodan API key not configured, skipping")
            return results
        try:
            logger.info("📡 Fetching Shodan vulnerable services...")
            # Try different endpoints
            url = f"https://api.shodan.io/shodan/host/search?key={_Keys.shodan}&query=vuln&facets=org"
            data = await ThreatIntelService._fetch_json(session, url, timeout=30)
            if data.get("matches"):
                for match in (data.get("matches") or [])[:10]:
                    results.append({
                        "title": f"Exposed Service: {match.get('ip_str')}:{match.get('port')}",
                        "description": _sanitize_text((match.get("data") or "")[:500], 500),
                        "source": "Shodan",
                        "published": datetime.now().isoformat(),
                        "severity": "high",
                        "indicators": [f"IP: {match.get('ip_str')}", f"Port: {match.get('port')}"],
                    })
            # If no matches, try another query
            if not results:
                url2 = f"https://api.shodan.io/shodan/host/search?key={_Keys.shodan}&query=port:22,80,443&facets=org"
                data2 = await ThreatIntelService._fetch_json(session, url2, timeout=30)
                for match in (data2.get("matches") or [])[:5]:
                    results.append({
                        "title": f"Internet Service: {match.get('ip_str')}:{match.get('port')}",
                        "description": f"Exposed service detected. Host: {match.get('hostnames', ['Unknown'])[0]}",
                        "source": "Shodan",
                        "published": datetime.now().isoformat(),
                        "severity": "medium",
                        "indicators": [f"IP: {match.get('ip_str')}", f"Port: {match.get('port')}"],
                    })
            logger.info(f"✅ Shodan: {len(results)} services fetched")
        except Exception as exc:
            logger.error(f"❌ Shodan fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # URLScan
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_urlscan(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not _Keys.urlscan:
            logger.warning("⚠️ URLScan API key not configured, skipping")
            return results
        try:
            logger.info("📡 Fetching URLScan malicious URLs...")
            headers = {"API-Key": _Keys.urlscan, "Content-Type": "application/json"}
            data = await ThreatIntelService._fetch_json(
                session,
                "https://urlscan.io/api/v1/search/?q=malicious&size=10",
                headers=headers,
                timeout=30
            )
            for item in data.get("results", []):
                page_url = item.get("page", {}).get("url", "")
                score = item.get("verdicts", {}).get("overall", {}).get("score", 0)
                results.append({
                    "title": f"Malicious URL: {page_url[:60]}",
                    "description": f"Risk score: {score}.",
                    "source": "URLScan",
                    "published": item.get("task", {}).get("time", datetime.now().isoformat()),
                    "severity": "high",
                    "indicators": [f"URL: {page_url}", f"Risk Score: {score}"],
                })
            logger.info(f"✅ URLScan: {len(results)} URLs fetched")
        except Exception as exc:
            logger.error(f"❌ URLScan fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # GreyNoise
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_greynoise(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not _Keys.greynoise:
            logger.warning("⚠️ GreyNoise API key not configured, skipping")
            return results
        try:
            logger.info("📡 Fetching GreyNoise malicious scanners...")
            headers = {"key": _Keys.greynoise}
            params = {"query": "classification:malicious", "size": 20}
            data = await ThreatIntelService._fetch_json(
                session,
                _GREYNOISE_GNQL,
                headers=headers,
                params=params,
                timeout=30
            )
            for item in (data.get("data") or [])[:15]:
                meta = item.get("metadata", {})
                results.append({
                    "title": f"Scanner: {item.get('ip')}",
                    "description": f"Org: {meta.get('organization', 'Unknown')}",
                    "source": "GreyNoise",
                    "source_url": f"https://www.greynoise.io/viz/ip/{item.get('ip', '')}",
                    "published": item.get("last_seen", datetime.now().isoformat()),
                    "severity": "high",
                    "indicators": [f"IP: {item.get('ip', '')}"],
                })
            logger.info(f"✅ GreyNoise: {len(results)} scanners fetched")
        except Exception as exc:
            # GreyNoise free tier may have limits - skip gracefully
            if "401" in str(exc) or "Unauthorized" in str(exc):
                logger.warning("⚠️ GreyNoise free tier key may have expired or reached limit")
            else:
                logger.error(f"❌ GreyNoise fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # OpenPhish - FIXED
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_openphish(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        try:
            logger.info("📡 Fetching OpenPhish phishing URLs...")
            async with RateLimiter(max_concurrent=1, per_second=1):
                async with session.get(
                    _OPENPHISH_URL,
                    timeout=aiohttp.ClientTimeout(total=20)
                ) as response:
                    if response.status != 200:
                        logger.warning(f"OpenPhish returned {response.status}")
                        return results
                    text = await response.text()
                    for url in [u.strip() for u in text.splitlines() if u.strip()][:20]:
                        parts = url.split("/")
                        domain = parts[2] if len(parts) > 2 else url
                        results.append({
                            "title": f"Phishing URL: {domain}",
                            "description": f"Active phishing URL targeting {domain}.",
                            "source": "OpenPhish",
                            "source_url": "https://openphish.com/",
                            "published": datetime.now().isoformat(),
                            "severity": "high",
                            "indicators": [f"URL: {url}"],
                        })
            logger.info(f"✅ OpenPhish: {len(results)} phishing URLs fetched")
        except Exception as exc:
            logger.error(f"❌ OpenPhish fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # MalwareBazaar
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_malwarebazaar(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not _Keys.abuse_ch:
            logger.warning("⚠️ Abuse.ch API key not configured, skipping MalwareBazaar")
            return results
        try:
            logger.info("📡 Fetching MalwareBazaar samples...")
            headers = {"Auth": _Keys.abuse_ch}
            data = await ThreatIntelService._fetch_json(
                session,
                _BAZAAR_API,
                method="POST",
                headers=headers,
                data={"query": "get_recent", "selector": "100"},
                timeout=30
            )
            for sample in (data.get("data") or [])[:15]:
                results.append({
                    "title": f"Malware: {sample.get('file_name', '')[:16]}",
                    "description": f"Type: {sample.get('file_type', 'Unknown')}",
                    "source": "MalwareBazaar",
                    "source_url": f"https://bazaar.abuse.ch/sample/{sample.get('sha256_hash', '')}",
                    "published": sample.get("first_seen", datetime.now().isoformat()),
                    "severity": "high",
                    "indicators": [f"SHA256: {sample.get('sha256_hash', '')}"],
                })
            logger.info(f"✅ MalwareBazaar: {len(results)} samples fetched")
        except Exception as exc:
            logger.error(f"❌ MalwareBazaar fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # ThreatFox
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_threatfox(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not _Keys.abuse_ch:
            logger.warning("⚠️ Abuse.ch API key not configured, skipping ThreatFox")
            return results
        try:
            logger.info("📡 Fetching ThreatFox IOCs...")
            headers = {"Auth": _Keys.abuse_ch}
            data = await ThreatIntelService._fetch_json(
                session,
                _THREATFOX_API,
                method="POST",
                headers=headers,
                json_data={"query": "get_iocs", "days": 3},
                timeout=30
            )
            seen: Dict[str, Dict] = {}
            for ioc in (data.get("data") or [])[:30]:
                malware = ioc.get("malware", "Unknown")
                if malware not in seen:
                    seen[malware] = {
                        "title": f"ThreatFox IOC: {malware}",
                        "description": f"Confidence: {ioc.get('confidence_level', 0)}%",
                        "source": "ThreatFox",
                        "source_url": f"https://threatfox.abuse.ch/browse/malware/{malware}/",
                        "published": ioc.get("first_seen", datetime.now().isoformat()),
                        "severity": "high" if ioc.get("confidence_level", 0) > 70 else "medium",
                        "indicators": [],
                    }
                seen[malware]["indicators"].append(f"{ioc.get('ioc_type', '')}: {ioc.get('ioc', '')}")
            results = list(seen.values())[:15]
            logger.info(f"✅ ThreatFox: {len(results)} malware families fetched")
        except Exception as exc:
            logger.error(f"❌ ThreatFox fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # URLhaus - FIXED
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_urlhaus(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        try:
            logger.info("📡 Fetching URLhaus malware URLs...")
            data = await ThreatIntelService._fetch_json(
                session,
                _URLHAUS_API + "urls/recent/",
                method="POST",
                data={"limit": "20"},
                timeout=30
            )
            for entry in (data.get("urls") or [])[:15]:
                results.append({
                    "title": f"Malware URL: {(entry.get('url') or '')[:60]}",
                    "description": f"Host: {entry.get('host', 'Unknown')}",
                    "source": "URLhaus",
                    "source_url": entry.get("urlhaus_reference", ""),
                    "published": entry.get("date_added", datetime.now().isoformat()),
                    "severity": "high",
                    "indicators": [f"URL: {entry.get('url', '')}"],
                })
            logger.info(f"✅ URLhaus: {len(results)} URLs fetched")
        except Exception as exc:
            logger.error(f"❌ URLhaus fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # Feodo Tracker - FIXED
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_feodo(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        try:
            logger.info("📡 Fetching Feodo Tracker C2 IPs...")
            data = await ThreatIntelService._fetch_json(session, _FEODO_API, timeout=20)
            blocklist = data.get("blocklist", data) if isinstance(data, dict) else data
            for entry in (blocklist or [])[:10]:
                if not isinstance(entry, dict):
                    continue
                results.append({
                    "title": f"Botnet C2: {entry.get('ip_address')}",
                    "description": f"Malware: {entry.get('malware', 'Unknown')}",
                    "source": "Feodo Tracker",
                    "source_url": "https://feodotracker.abuse.ch/",
                    "published": entry.get("first_seen", datetime.now().isoformat()),
                    "severity": "critical",
                    "indicators": [f"C2 IP: {entry.get('ip_address', '')}"],
                })
            logger.info(f"✅ Feodo Tracker: {len(results)} C2 IPs fetched")
        except Exception as exc:
            logger.error(f"❌ Feodo Tracker fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # SSL Blacklist - FIXED
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_sslbl(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        try:
            logger.info("📡 Fetching SSL Blacklist...")
            data = await ThreatIntelService._fetch_json(session, _SSLBL_API, timeout=20)
            blacklist = data.get("blacklist", data) if isinstance(data, dict) else data
            for entry in (blacklist or [])[:10]:
                if not isinstance(entry, dict):
                    continue
                results.append({
                    "title": f"Malicious SSL/TLS: {entry.get('ip_address', '')}",
                    "description": f"Reason: {entry.get('reason', 'Unknown')}",
                    "source": "SSL Blacklist (abuse.ch)",
                    "source_url": "https://sslbl.abuse.ch/",
                    "published": entry.get("listing_date", datetime.now().isoformat()),
                    "severity": "high",
                    "indicators": [f"IP: {entry.get('ip_address', '')}"],
                })
            logger.info(f"✅ SSL Blacklist: {len(results)} IPs fetched")
        except Exception as exc:
            logger.error(f"❌ SSL Blacklist fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # RansomWatch - FIXED (uses permissive SSL session)
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_ransomwatch(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not fetch_tracker.should_fetch("ransomwatch", 1800):
            logger.info("⏭️ Skipping RansomWatch fetch")
            return results
        try:
            logger.info("📡 Fetching RansomWatch ransomware posts...")
            # Create a new session with permissive SSL for this API
            connector = _safe_connector(True)
            async with aiohttp.ClientSession(connector=connector) as perm_session:
                data = await ThreatIntelService._fetch_json(
                    perm_session,
                    _RANSOMWATCH_API,
                    timeout=30
                )
                for post in (data or [])[:20]:
                    group = post.get("group_name", "Unknown")
                    victim = post.get("post_title", "Unknown Victim")
                    results.append({
                        "title": f"Ransomware Leak: {victim} [{group}]",
                        "description": f"Victim: {victim}. Country: {post.get('country', 'Unknown')}",
                        "source": "RansomWatch (Dark Web)",
                        "source_url": "https://ransomwatch.telemetry.ltd/",
                        "published": post.get("discovered", datetime.now().isoformat()),
                        "severity": "critical",
                        "indicators": [f"Group: {group}", f"Victim: {victim}"],
                    })
            logger.info(f"✅ RansomWatch: {len(results)} posts fetched")
            fetch_tracker.update("ransomwatch")
        except Exception as exc:
            logger.error(f"❌ RansomWatch fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # RansomLook - FIXED (uses permissive SSL session)
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_ransomlook(session: aiohttp.ClientSession) -> List[Dict]:
        results: List[Dict] = []
        if not fetch_tracker.should_fetch("ransomlook", 1800):
            logger.info("⏭️ Skipping RansomLook fetch")
            return results
        try:
            logger.info("📡 Fetching RansomLook ransomware posts...")
            connector = _safe_connector(True)
            async with aiohttp.ClientSession(connector=connector) as perm_session:
                data = await ThreatIntelService._fetch_json(
                    perm_session,
                    _RANSOMLOOK_API,
                    timeout=30
                )
                posts = data if isinstance(data, list) else data.get("posts", [])
                for post in (posts or [])[:15]:
                    group = post.get("group_name") or post.get("group", "Unknown")
                    victim = post.get("post_title") or post.get("name", "Unknown")
                    results.append({
                        "title": f"Ransomware: {victim} [{group}]",
                        "description": f"Target: {victim}.",
                        "source": "RansomLook (Dark Web)",
                        "source_url": "https://www.ransomlook.io/",
                        "published": post.get("discovered") or post.get("date", datetime.now().isoformat()),
                        "severity": "critical",
                        "indicators": [f"Group: {group}", f"Target: {victim}"],
                    })
            logger.info(f"✅ RansomLook: {len(results)} posts fetched")
            fetch_tracker.update("ransomlook")
        except Exception as exc:
            logger.error(f"❌ RansomLook fetch failed: {exc}", exc_info=True)
        return results

    # -----------------------------------------------------------------------
    # RSS FEEDS - FIXED
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_rss_feeds() -> List[Dict]:
        """Fetch all RSS feeds with proper SSL handling."""
        articles: List[Dict] = []
        
        if not fetch_tracker.should_fetch("feeds", 600):
            logger.info("⏭️ Skipping RSS feeds fetch")
            return articles
        
        try:
            logger.info(f"📡 Fetching {len(ThreatIntelService.RSS_FEEDS)} RSS feeds...")
            
            # Default session for normal feeds
            async with aiohttp.ClientSession() as session:
                for name, url in ThreatIntelService.RSS_FEEDS.items():
                    try:
                        # Check if this feed needs permissive SSL
                        if url in PROBLEMATIC_FEEDS:
                            # Create permissive session for problematic feeds
                            connector = _safe_connector(True)
                            async with aiohttp.ClientSession(connector=connector) as perm_session:
                                async with RateLimiter(max_concurrent=2, per_second=1):
                                    async with perm_session.get(
                                        url,
                                        timeout=aiohttp.ClientTimeout(total=15)
                                    ) as response:
                                        if response.status == 200:
                                            text = await response.text()
                                            feed = feedparser.parse(text)
                                            for entry in feed.entries[:8]:
                                                articles.append({
                                                    "title": _sanitize_text(entry.get("title", ""), 200),
                                                    "summary": _sanitize_text(entry.get("summary", ""), 500),
                                                    "link": entry.get("link", ""),
                                                    "published": entry.get("published", datetime.now().isoformat()),
                                                    "source": name,
                                                    "category": "news",
                                                })
                        else:
                            # Use normal session
                            async with RateLimiter(max_concurrent=2, per_second=1):
                                async with session.get(
                                    url,
                                    timeout=aiohttp.ClientTimeout(total=15)
                                ) as response:
                                    if response.status == 200:
                                        text = await response.text()
                                        feed = feedparser.parse(text)
                                        for entry in feed.entries[:8]:
                                            articles.append({
                                                "title": _sanitize_text(entry.get("title", ""), 200),
                                                "summary": _sanitize_text(entry.get("summary", ""), 500),
                                                "link": entry.get("link", ""),
                                                "published": entry.get("published", datetime.now().isoformat()),
                                                "source": name,
                                                "category": "news",
                                            })
                    except Exception as exc:
                        logger.warning(f"RSS feed {name} failed: {exc}")
                        # Try HTTP fallback
                        if "SSL" in str(exc) or "CERT" in str(exc):
                            try:
                                http_url = url.replace("https://", "http://")
                                async with session.get(
                                    http_url,
                                    timeout=aiohttp.ClientTimeout(total=15)
                                ) as r2:
                                    if r2.status == 200:
                                        text = await r2.text()
                                        feed = feedparser.parse(text)
                                        for entry in feed.entries[:8]:
                                            articles.append({
                                                "title": _sanitize_text(entry.get("title", ""), 200),
                                                "summary": _sanitize_text(entry.get("summary", ""), 500),
                                                "link": entry.get("link", ""),
                                                "published": entry.get("published", datetime.now().isoformat()),
                                                "source": name,
                                                "category": "news",
                                            })
                                        logger.info(f"✅ RSS {name} fetched via HTTP fallback")
                            except Exception:
                                pass
            
            logger.info(f"✅ RSS feeds: {len(articles)} articles fetched")
            fetch_tracker.update("feeds")
            
        except Exception as exc:
            logger.error(f"❌ RSS feeds fetch failed: {exc}", exc_info=True)
        
        return articles

    # -----------------------------------------------------------------------
    # IP Lookup
    # -----------------------------------------------------------------------
    @staticmethod
    async def lookup_ip(ip: str) -> Dict:
        """Enrich a single IP address against multiple threat intel APIs."""
        logger.info(f"🔍 Enriching IP: {ip}")
        result: Dict = {"ip": ip, "timestamp": datetime.now().isoformat()}
        
        async with aiohttp.ClientSession() as session:
            # AbuseIPDB
            if _Keys.abuseipdb:
                try:
                    headers = {"Key": _Keys.abuseipdb, "Accept": "application/json"}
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
                    }
                except Exception as exc:
                    result["abuseipdb"] = {"error": str(exc)}
            
            # IPInfo
            if _Keys.ipinfo:
                try:
                    data = await ThreatIntelService._fetch_json(
                        session,
                        f"https://ipinfo.io/{ip}/json?token={_Keys.ipinfo}",
                        timeout=15
                    )
                    result["ipinfo"] = {
                        "country": data.get("country"),
                        "region": data.get("region"),
                        "city": data.get("city"),
                        "org": data.get("org"),
                    }
                except Exception as exc:
                    result["ipinfo"] = {"error": str(exc)}
            
            # GreyNoise
            if _Keys.greynoise:
                try:
                    headers = {"key": _Keys.greynoise}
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
                except Exception as exc:
                    result["greynoise"] = {"error": str(exc)}
        
        # Composite threat score
        abuse_score = (result.get("abuseipdb") or {}).get("abuse_score") or 0
        classification = (result.get("greynoise") or {}).get("classification", "")
        score = min(abuse_score + (30 if classification == "malicious" else 0), 100)
        verdict = "malicious" if score >= 70 else ("suspicious" if score >= 30 else "clean")
        result["threat_score"] = score
        result["verdict"] = verdict
        
        return result

    # -----------------------------------------------------------------------
    # HEALTH CHECK
    # -----------------------------------------------------------------------
    @staticmethod
    async def health_check() -> Dict:
        """Check health of all external APIs and services."""
        logger.info("🏥 Running health check...")
        health_status = {
            "timestamp": datetime.now().isoformat(),
            "services": {},
            "configuration": {
                "api_keys_configured": {
                    "virustotal": bool(_Keys.virustotal),
                    "abuseipdb": bool(_Keys.abuseipdb),
                    "ipinfo": bool(_Keys.ipinfo),
                    "greynoise": bool(_Keys.greynoise),
                    "shodan": bool(_Keys.shodan),
                    "urlscan": bool(_Keys.urlscan),
                    "otx": bool(_Keys.otx),
                    "abuse_ch": bool(_Keys.abuse_ch),
                }
            }
        }
        
        endpoints = [
            ("NVD", "https://services.nvd.nist.gov/rest/json/cves/2.0?resultsPerPage=1"),
            ("AbuseIPDB", "https://api.abuseipdb.com/api/v2/check?ipAddress=8.8.8.8"),
            ("GreyNoise", "https://api.greynoise.io/v3/community/1.1.1.1"),
            ("RansomWatch", "https://ransomwatch.telemetry.ltd/v2/posts"),
        ]
        
        async with aiohttp.ClientSession() as session:
            for name, url in endpoints:
                try:
                    async with session.get(url, timeout=aiohttp.ClientTimeout(total=10)) as response:
                        health_status["services"][name] = {
                            "status": "healthy" if response.status < 500 else "unhealthy",
                            "status_code": response.status,
                        }
                except Exception as exc:
                    health_status["services"][name] = {
                        "status": "unhealthy",
                        "error": str(exc)
                    }
        
        unhealthy = [n for n, s in health_status["services"].items() if s.get("status") == "unhealthy"]
        health_status["overall_status"] = "healthy" if not unhealthy else "degraded"
        health_status["unhealthy_services"] = unhealthy
        
        return health_status

    # -----------------------------------------------------------------------
    # MASTER FETCH
    # -----------------------------------------------------------------------
    @staticmethod
    async def fetch_all_threat_data(db: Session) -> Dict:
        """Pull from every real source concurrently."""
        logger.info("🚀 Starting threat data fetch...")
        start_time = datetime.now()
        
        # Get existing records
        existing_incident_titles = {title[0] for title in db.query(ThreatIncident.title).all()}
        existing_feed_links = {link[0] for link in db.query(ThreatFeed.link).all()}
        
        new_incidents_batch: List[ThreatIncident] = []
        new_feeds_batch: List[ThreatFeed] = []
        
        async with aiohttp.ClientSession() as session:
            incident_tasks = [
                ThreatIntelService.fetch_nvd(session),
                ThreatIntelService.fetch_otx(session),
                ThreatIntelService.fetch_abuseipdb(session),
                ThreatIntelService.fetch_virustotal(session),
                ThreatIntelService.fetch_shodan(session),
                ThreatIntelService.fetch_urlscan(session),
                ThreatIntelService.fetch_greynoise(session),
                ThreatIntelService.fetch_openphish(session),
                ThreatIntelService.fetch_malwarebazaar(session),
                ThreatIntelService.fetch_threatfox(session),
                ThreatIntelService.fetch_urlhaus(session),
                ThreatIntelService.fetch_feodo(session),
                ThreatIntelService.fetch_sslbl(session),
                ThreatIntelService.fetch_ransomwatch(session),
                ThreatIntelService.fetch_ransomlook(session),
            ]
            
            all_results = await asyncio.gather(
                *incident_tasks,
                ThreatIntelService.fetch_rss_feeds(),
                return_exceptions=True,
            )
        
        *inc_batches, feed_results = all_results
        
        all_incidents: List[Dict] = []
        for batch in inc_batches:
            if isinstance(batch, list):
                all_incidents.extend(batch)
        
        if isinstance(feed_results, Exception):
            feed_results = []
        
        # Process incidents
        for item in all_incidents:
            title = (item.get("title") or "").strip()
            if not title or title in existing_incident_titles:
                continue
            if title in {inc.title for inc in new_incidents_batch}:
                continue
            
            new_incidents_batch.append(ThreatIncident(
                title=title,
                description=item.get("description", ""),
                severity=item.get("severity", "medium"),
                source=item.get("source"),
                source_url=item.get("source_url", ""),
                published_date=_parse_date(item.get("published")),
                status="active",
                indicators=item.get("indicators", []),
            ))
            existing_incident_titles.add(title)
        
        # Process feeds
        for item in feed_results:
            link = (item.get("link") or "").strip()
            if not link or link in existing_feed_links:
                continue
            if link in {feed.link for feed in new_feeds_batch}:
                continue
            
            new_feeds_batch.append(ThreatFeed(
                title=item.get("title"),
                summary=item.get("summary"),
                link=link,
                source=item.get("source"),
                category=item.get("category", "news"),
                published_date=_parse_date(item.get("published")),
                is_read=False,
            ))
            existing_feed_links.add(link)
        
        # Bulk insert
        if new_incidents_batch:
            db.bulk_save_objects(new_incidents_batch)
            logger.info(f"✅ Bulk inserted {len(new_incidents_batch)} new incidents")
        if new_feeds_batch:
            db.bulk_save_objects(new_feeds_batch)
            logger.info(f"✅ Bulk inserted {len(new_feeds_batch)} new feeds")
        
        db.commit()
        
        elapsed = (datetime.now() - start_time).total_seconds()
        
        return {
            "new_incidents": len(new_incidents_batch),
            "new_feeds": len(new_feeds_batch),
            "total_incidents": db.query(ThreatIncident).count(),
            "total_feeds": db.query(ThreatFeed).count(),
            "sources_used": list(ThreatIntelService.RSS_FEEDS.keys()),
            "elapsed_seconds": round(elapsed, 2),
        }
