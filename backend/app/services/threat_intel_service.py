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
    async def fetch_nvd_data(db: Session = None) -> List[Dict]:
        """Fetch REAL CVEs from NVD - NO DUMMY DATA.
        Also persists CPE product rows into cve_products when db is provided.
        """
        try:
            from app.services.cve_matcher import (
                normalize_cve_id,
                extract_cpes_from_nvd_item,
                extract_cvss,
                severity_from_cvss,
                parse_cpe23,
            )
            from app.models.cve_product import CveProduct
            import uuid as _uuid

            url = "https://services.nvd.nist.gov/rest/json/cves/2.0?resultsPerPage=50"
            async with aiohttp.ClientSession() as session:
                async with session.get(url, timeout=30) as response:
                    if response.status == 200:
                        data = await response.json()
                        results = []
                        for vuln in data.get("vulnerabilities", []):
                            cve = vuln.get("cve", {})
                            cve_id = normalize_cve_id(cve.get("id"))
                            if not cve_id:
                                continue

                            score, sev_label = extract_cvss(vuln)
                            # fallback to old path if metrics empty
                            metrics = cve.get("metrics", {})
                            cvss_v3 = (metrics.get("cvssMetricV31") or metrics.get("cvssMetricV30") or [{}])
                            cvss_v3 = cvss_v3[0].get("cvssData", {}) if cvss_v3 else {}
                            if score is None:
                                score = cvss_v3.get("baseScore")
                                try:
                                    score = float(score) if score is not None else None
                                except Exception:
                                    score = None
                            severity = severity_from_cvss(score, sev_label or cvss_v3.get("baseSeverity"))

                            descs = cve.get("descriptions") or [{}]
                            description = (descs[0].get("value") or "")[:1000]

                            results.append({
                                "title": cve_id,  # fixed: no double CVE- prefix
                                "description": description,
                                "severity": severity,
                                "source": "NVD",
                                "source_url": f"https://nvd.nist.gov/vuln/detail/{cve_id}",
                                "published": cve.get("published"),
                                "indicators": [f"CVSS: {score if score is not None else 0}", cve_id],
                                "category": "vulnerability",
                            })

                            # Persist CPE → cve_products for asset/software matching
                            if db is not None:
                                cpes = extract_cpes_from_nvd_item(vuln)
                                if not cpes:
                                    # still store a product-less row so CVE exists in table
                                    exists = db.query(CveProduct).filter(
                                        CveProduct.cve_id == cve_id,
                                        CveProduct.cpe_uri.is_(None),
                                    ).first()
                                    if not exists:
                                        db.add(CveProduct(
                                            id=str(_uuid.uuid4()),
                                            cve_id=cve_id,
                                            title=cve_id,
                                            description=description,
                                            severity=severity,
                                            cvss_score=score,
                                            raw_source="nvd",
                                        ))
                                for cpe in cpes:
                                    parsed = parse_cpe23(cpe)
                                    exists = db.query(CveProduct).filter(
                                        CveProduct.cve_id == cve_id,
                                        CveProduct.cpe_uri == cpe,
                                    ).first()
                                    if exists:
                                        continue
                                    db.add(CveProduct(
                                        id=str(_uuid.uuid4()),
                                        cve_id=cve_id,
                                        title=cve_id,
                                        description=description,
                                        severity=severity,
                                        cvss_score=score,
                                        vendor=parsed.get("vendor"),
                                        product=parsed.get("product"),
                                        version_exact=parsed.get("version"),
                                        cpe_uri=cpe,
                                        raw_source="nvd",
                                    ))
                        if db is not None:
                            try:
                                db.commit()
                            except Exception as e:
                                db.rollback()
                                print(f"❌ cve_products commit failed: {e}")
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
    async def lookup_cve(cve_id: str) -> Dict:
        """Real-time single CVE lookup via NVD."""
        from app.services.cve_matcher import normalize_cve_id, extract_cpes_from_nvd_item, extract_cvss, severity_from_cvss, parse_cpe23
        cve_id = normalize_cve_id(cve_id)
        try:
            headers = {}
            if settings.NVD_API_KEY:
                headers["apiKey"] = settings.NVD_API_KEY
            url = f"https://services.nvd.nist.gov/rest/json/cves/2.0?cveId={cve_id}"
            async with aiohttp.ClientSession() as session:
                async with session.get(url, headers=headers, timeout=15) as response:
                    if response.status != 200:
                        return {"error": f"NVD returned status {response.status}"}
                    data = await response.json()
                    vulns = data.get("vulnerabilities", [])
                    if not vulns:
                        return {"error": "CVE not found"}
                    vuln = vulns[0]
                    cve = vuln.get("cve", {})
                    score, sev_label = extract_cvss(vuln)
                    severity = severity_from_cvss(score, sev_label)
                    descs = cve.get("descriptions") or [{}]
                    description = next((d.get("value") for d in descs if d.get("lang") == "en"), descs[0].get("value", ""))
                    cpe_uris = extract_cpes_from_nvd_item(vuln)
                    affected_products = []
                    for uri in cpe_uris[:10]:
                        parsed = parse_cpe23(uri)
                        if parsed.get("product"):
                            affected_products.append(parsed)
                    refs = [r.get("url") for r in (cve.get("references") or [])[:5]]
                    return {
                        "cve_id": cve_id,
                        "description": description,
                        "severity": severity,
                        "cvss_score": score,
                        "published_date": cve.get("published"),
                        "last_modified": cve.get("lastModified"),
                        "affected_products": affected_products,
                        "references": refs,
                        "source": "NVD",
                    }
        except Exception as e:
            return {"error": str(e)}

    @staticmethod
    async def lookup_ip(ip_address: str) -> Dict:
        """Real-time single IP lookup via AbuseIPDB /check endpoint."""
        if not settings.ABUSEIPDB_API_KEY:
            return {"error": "AbuseIPDB API key not configured"}
        try:
            headers = {"Key": settings.ABUSEIPDB_API_KEY, "Accept": "application/json"}
            url = "https://api.abuseipdb.com/api/v2/check"
            params = {"ipAddress": ip_address, "maxAgeInDays": 90, "verbose": ""}
            async with aiohttp.ClientSession() as session:
                async with session.get(url, headers=headers, params=params, timeout=15) as response:
                    if response.status == 200:
                        payload = await response.json()
                        d = payload.get("data", {})
                        return {
                            "ip_address": d.get("ipAddress"),
                            "abuse_confidence_score": d.get("abuseConfidenceScore"),
                            "country_code": d.get("countryCode"),
                            "country_name": d.get("countryName"),
                            "isp": d.get("isp"),
                            "domain": d.get("domain"),
                            "usage_type": d.get("usageType"),
                            "is_tor": d.get("isTor"),
                            "total_reports": d.get("totalReports"),
                            "num_distinct_users": d.get("numDistinctUsers"),
                            "last_reported_at": d.get("lastReportedAt"),
                            "source": "AbuseIPDB",
                        }
                    return {"error": f"AbuseIPDB returned status {response.status}"}
        except Exception as e:
            return {"error": str(e)}

    @staticmethod
    async def lookup_domain(domain: str) -> Dict:
        """Real-time domain lookup via VirusTotal."""
        if not settings.VIRUSTOTAL_API_KEY:
            return {"error": "VirusTotal API key not configured"}
        try:
            headers = {"x-apikey": settings.VIRUSTOTAL_API_KEY}
            url = f"https://www.virustotal.com/api/v3/domains/{domain}"
            async with aiohttp.ClientSession() as session:
                async with session.get(url, headers=headers, timeout=15) as response:
                    if response.status == 200:
                        payload = await response.json()
                        attrs = payload.get("data", {}).get("attributes", {})
                        stats = attrs.get("last_analysis_stats", {})
                        return {
                            "domain": domain,
                            "reputation": attrs.get("reputation"),
                            "malicious_votes": stats.get("malicious", 0),
                            "suspicious_votes": stats.get("suspicious", 0),
                            "harmless_votes": stats.get("harmless", 0),
                            "categories": attrs.get("categories", {}),
                            "creation_date": attrs.get("creation_date"),
                            "last_analysis_date": attrs.get("last_analysis_date"),
                            "source": "VirusTotal",
                        }
                    return {"error": f"VirusTotal returned status {response.status}"}
        except Exception as e:
            return {"error": str(e)}

    @staticmethod
    async def bulk_ioc_lookup(iocs: List[str]) -> Dict:
        """Look up multiple IOCs (IPs or domains) in one call."""
        results = {}
        ip_pattern = re.compile(r'^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$')
        for ioc in iocs:
            if ip_pattern.match(ioc):
                results[ioc] = await ThreatIntelService.lookup_ip(ioc)
            else:
                results[ioc] = await ThreatIntelService.lookup_domain(ioc)
        return results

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
        nvd_results = await ThreatIntelService.fetch_nvd_data(db)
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
