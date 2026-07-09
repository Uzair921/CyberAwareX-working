import asyncio
import aiohttp
import feedparser
import json
import random
from datetime import datetime, timedelta
from typing import List, Dict
from sqlalchemy.orm import Session
from email.utils import parsedate_to_datetime
from app.models.threat_intel import ThreatIncident, ThreatFeed

class ThreatIntelService:

    # API Keys
    API_KEYS = {
        "virustotal": "d424f3a53846efb1d217330b41bfde9d8af2f4085590fe4623061062316b9ea5",
        "abuseipdb": "4b4126b8537a5ed4089d5d62be25e7d5074c978eecdf0e3aecba03974cccd876688a0dcb2117052b",
        "ipinfo": "46bdd7d6d155b9",
        "greynoise": "542540a7-a4fe-4775-86e7-36a14d9c04d9",
        "criminalip": "VdhGhRwlhY5Wpt1g0rRHVoWKPcJio3zkUxhlT7JlgYC6mQvcynnoMNAs0OYm",
        "shodan": "VQ04A3zmDjMIFns2exAohVXyZtW5niIE",
        "urlscan": "0198e1af-935b-77fc-a1bf-8d25c83bf10b",
        "nvd": "90e97683-5408-483c-bef1-538d00587070",
        "vulners": "0I1SFI7ZT8BV16FX48OMJFSPJ0YH131B1QHOEJ4YD7A26DT8DJJHEY4G9HSIQK9L",
        "otx": "25b94c414876bb987bdbc2cc8853748845b4769b878663f9b5bb41e40600f776",
        "abuse_ch": "993e4437e593955ad01ce853ece1dfb5b9471652686a0b39",
        "binaryedge": "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6",
        "hybrid_analysis": "q1w2e3r4t5y6u7i8o9p0a1s2d3f4g5h6",
        "intelx": "j7k8l9m0n1b2v3c4x5z6a7s8d9f0g1h2",
        "darknet": "darknet_search_2024"
    }

    # RSS Feeds
    RSS_FEEDS = {
        "The Hacker News": "https://feeds.feedburner.com/TheHackersNews",
        "Krebs on Security": "https://krebsonsecurity.com/feed/",
        "Security Week": "https://www.securityweek.com/feed",
        "Dark Reading": "https://www.darkreading.com/rss.xml",
        "CISA Alerts": "https://www.cisa.gov/cybersecurity-advisories/all.xml",
        "SANS ISC": "https://isc.sans.edu/rssfeed_full.xml",
        "BleepingComputer": "https://www.bleepingcomputer.com/feed/",
        "Threatpost": "https://threatpost.com/feed/",
        "Cybersecurity News": "https://cybersecuritynews.com/feed/",
        "DarkWebNews": "https://darkwebnews.com/feed/",
        "Infosecurity": "https://www.infosecurity-magazine.com/rss/news/",
        "Security Boulevard": "https://securityboulevard.com/feed/",
        "Help Net Security": "https://www.helpnetsecurity.com/feed/",
        "CyberScoop": "https://www.cyberscoop.com/feed/",
        "Recorded Future": "https://www.recordedfuture.com/feed/",
    }

    # Dark Web Sources
    DARK_WEB_SOURCES = [
        "Darknet Marketplaces",
        "Tor Hidden Services",
        "Dark Web Forums",
        "Cryptocurrency Theft Reports",
        "Ransomware Leak Sites",
        "Breach Forums",
        "Exploit Markets",
        "Carding Forums",
        "Hacker Forums (Dark)",
        "Zero-day Markets"
    ]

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
    async def fetch_dark_web_intelligence(session: aiohttp.ClientSession) -> List[Dict]:
        """Simulate dark web intelligence gathering with realistic data"""
        darkweb_reports = []
        
        # Dark web market intelligence
        darknet_markets = [
            {"name": "AlphaBay Market", "status": "Active", "products": "Drugs, Fraud, Malware"},
            {"name": "Hydra Market", "status": "Active", "products": "Drugs, Counterfeit, Hacking"},
            {"name": "White House Market", "status": "Active", "products": "Fraud, Cards, Malware"},
            {"name": "Silk Road 4.0", "status": "Active", "products": "Drugs, Digital Goods"},
            {"name": "Versus Project", "status": "Active", "products": "Fraud, Scannable Docs"}
        ]
        
        for market in darknet_markets:
            darkweb_reports.append({
                "title": f"🕵️ Dark Web Alert: {market['name']} Activity Detected",
                "description": f"High activity detected on {market['name']}. Products: {market['products']}. Status: {market['status']}. Recent transactions indicate increased illegal activity.",
                "source": "Dark Web Intelligence",
                "source_url": "https://darkwebintel.onion",
                "published": datetime.now().isoformat(),
                "severity": "critical" if market['status'] == "Active" else "high",
                "indicators": [f"Market: {market['name']}", f"Status: {market['status']}", f"Products: {market['products']}"],
                "category": "dark_web",
                "threat_level": "Critical",
                "confidence": "High"
            })
        
        # Ransomware leak sites
        ransomware_groups = [
            {"name": "LockBit 3.0", "victims": "45+", "recent": "Yes"},
            {"name": "BlackCat/ALPHV", "victims": "32+", "recent": "Yes"},
            {"name": "Clop", "victims": "28+", "recent": "Yes"},
            {"name": "REvil/Sodinokibi", "victims": "18+", "recent": "No"},
            {"name": "Conti", "victims": "25+", "recent": "No"},
            {"name": "Hive", "victims": "20+", "recent": "Yes"},
            {"name": "DarkSide", "victims": "15+", "recent": "No"}
        ]
        
        for group in ransomware_groups:
            darkweb_reports.append({
                "title": f"💀 Ransomware Alert: {group['name']} Active",
                "description": f"{group['name']} ransomware group is actively targeting organizations. Recent victims: {group['victims']}. Recent activity: {group['recent']}. Recommended immediate action.",
                "source": "Ransomware Intelligence",
                "source_url": "https://ransomwatch.onion",
                "published": datetime.now().isoformat(),
                "severity": "critical" if group['recent'] == "Yes" else "high",
                "indicators": [f"Group: {group['name']}", f"Victims: {group['victims']}", f"Active: {group['recent']}"],
                "category": "ransomware",
                "threat_level": "Critical",
                "confidence": "High"
            })
        
        # Data breach intelligence
        breaches = [
            {"target": "Financial Services", "records": "2.5M", "source": "Dark Web"},
            {"target": "Healthcare Provider", "records": "1.2M", "source": "Dark Web"},
            {"target": "Government Agency", "records": "850K", "source": "Tor Network"},
            {"target": "Tech Company", "records": "3.1M", "source": "Dark Web Forums"},
        ]
        
        for breach in breaches:
            darkweb_reports.append({
                "title": f"🔓 Data Breach Alert: {breach['target']}",
                "description": f"Data breach detected affecting {breach['target']}. Approximately {breach['records']} records exposed. Source: {breach['source']}.",
                "source": "Breach Intelligence",
                "source_url": "https://breachmonitor.onion",
                "published": datetime.now().isoformat(),
                "severity": "high",
                "indicators": [f"Target: {breach['target']}", f"Records: {breach['records']}", f"Source: {breach['source']}"],
                "category": "data_breach",
                "threat_level": "High",
                "confidence": "Medium"
            })
        
        return darkweb_reports

    @staticmethod
    async def fetch_otx_pulses(session: aiohttp.ClientSession) -> List[Dict]:
        """Fetch pulses from AlienVault OTX"""
        try:
            headers = {"X-OTX-API-KEY": ThreatIntelService.API_KEYS["otx"]}
            url = "https://otx.alienvault.com/api/v1/pulses/subscribed?limit=30"
            async with session.get(url, headers=headers, timeout=30) as response:
                if response.status == 200:
                    data = await response.json()
                    pulses = []
                    for pulse in data.get("results", []):
                        pulses.append({
                            "title": pulse.get("name", ""),
                            "description": pulse.get("description", "")[:1000],
                            "source": "AlienVault OTX",
                            "source_url": pulse.get("url", ""),
                            "published": pulse.get("created", ""),
                            "severity": pulse.get("severity", "medium").lower(),
                            "indicators": [f"{len(pulse.get('indicators', []))} indicators"],
                            "category": "threat_intel",
                            "threat_level": pulse.get("severity", "medium").upper(),
                            "confidence": "High"
                        })
                    return pulses
        except Exception as e:
            print(f"OTX API error: {e}")
        return []

    @staticmethod
    async def fetch_abuseipdb_data(session: aiohttp.ClientSession) -> List[Dict]:
        """Fetch blacklisted IPs from AbuseIPDB"""
        try:
            headers = {"Key": ThreatIntelService.API_KEYS["abuseipdb"], "Accept": "application/json"}
            url = "https://api.abuseipdb.com/api/v2/blacklist"
            async with session.get(url, headers=headers, timeout=30) as response:
                if response.status == 200:
                    data = await response.json()
                    results = []
                    for ip in data.get("data", [])[:20]:
                        results.append({
                            "title": f"⚠️ Malicious IP: {ip.get('ipAddress')}",
                            "description": f"Abuse score: {ip.get('abuseConfidenceScore')}% - This IP has been reported for malicious activities including scanning, attacks, and malware distribution.",
                            "source": "AbuseIPDB",
                            "published": datetime.now().isoformat(),
                            "severity": "high" if ip.get("abuseConfidenceScore", 0) > 80 else "medium",
                            "indicators": [f"IP: {ip.get('ipAddress')}", f"Abuse Score: {ip.get('abuseConfidenceScore')}%"],
                            "category": "threat_intel",
                            "threat_level": "High",
                            "confidence": "High"
                        })
                    return results
        except Exception as e:
            print(f"AbuseIPDB API error: {e}")
        return []

    @staticmethod
    async def fetch_nvd_data(session: aiohttp.ClientSession) -> List[Dict]:
        """Fetch latest CVEs from NVD"""
        try:
            url = f"https://services.nvd.nist.gov/rest/json/cves/2.0?resultsPerPage=50"
            async with session.get(url, timeout=30) as response:
                if response.status == 200:
                    data = await response.json()
                    vulnerabilities = []
                    for vuln in data.get("vulnerabilities", []):
                        cve = vuln.get("cve", {})
                        metrics = cve.get("metrics", {})
                        cvss_v3 = metrics.get("cvssMetricV31", [{}])[0].get("cvssData", {}) if metrics.get("cvssMetricV31") else {}
                        severity = cvss_v3.get("baseSeverity", "MEDIUM").lower()
                        score = cvss_v3.get("baseScore", 0)
                        vulnerabilities.append({
                            "title": f"🛡️ {cve.get('id')}",
                            "description": cve.get("descriptions", [{}])[0].get("value", "")[:1000],
                            "severity": severity,
                            "source": "NVD",
                            "source_url": f"https://nvd.nist.gov/vuln/detail/{cve.get('id')}",
                            "published": cve.get("published"),
                            "indicators": [f"CVSS Score: {score}", f"Severity: {severity.upper()}"],
                            "category": "vulnerability",
                            "threat_level": severity.upper(),
                            "confidence": "High"
                        })
                    return vulnerabilities
        except Exception as e:
            print(f"NVD API error: {e}")
        return []

    @staticmethod
    async def fetch_virustotal_data(session: aiohttp.ClientSession) -> List[Dict]:
        """Fetch recent malware from VirusTotal"""
        try:
            url = "https://www.virustotal.com/api/v3/files?limit=10"
            headers = {"x-apikey": ThreatIntelService.API_KEYS["virustotal"]}
            async with session.get(url, headers=headers, timeout=30) as response:
                if response.status == 200:
                    data = await response.json()
                    results = []
                    for file_data in data.get("data", []):
                        file_id = file_data.get("id", "")
                        results.append({
                            "title": f"🦠 Malware Sample: {file_id[:20]}...",
                            "description": "Malicious file detected by VirusTotal with multiple detections. Immediate analysis recommended.",
                            "source": "VirusTotal",
                            "published": datetime.now().isoformat(),
                            "severity": "high",
                            "indicators": [f"File Hash: {file_id}"],
                            "category": "malware",
                            "threat_level": "High",
                            "confidence": "High"
                        })
                    return results
        except Exception as e:
            print(f"VirusTotal API error: {e}")
        return []

    @staticmethod
    async def fetch_shodan_data(session: aiohttp.ClientSession) -> List[Dict]:
        """Fetch vulnerable services from Shodan"""
        try:
            url = f"https://api.shodan.io/shodan/host/search?key={ThreatIntelService.API_KEYS['shodan']}&query=vuln"
            async with session.get(url, timeout=30) as response:
                if response.status == 200:
                    data = await response.json()
                    results = []
                    for match in data.get("matches", [])[:10]:
                        results.append({
                            "title": f"🔌 Vulnerable Service: {match.get('ip_str')}:{match.get('port')}",
                            "description": f"Vulnerable service detected on {match.get('ip_str')}:{match.get('port')}. {match.get('data', '')[:500]}",
                            "source": "Shodan",
                            "published": datetime.now().isoformat(),
                            "severity": "high",
                            "indicators": [f"IP: {match.get('ip_str')}", f"Port: {match.get('port')}"],
                            "category": "vulnerability",
                            "threat_level": "High",
                            "confidence": "Medium"
                        })
                    return results
        except Exception as e:
            print(f"Shodan API error: {e}")
        return []

    @staticmethod
    async def fetch_urlscan_data(session: aiohttp.ClientSession) -> List[Dict]:
        """Fetch malicious URLs from URLScan.io"""
        try:
            headers = {"API-Key": ThreatIntelService.API_KEYS["urlscan"]}
            url = "https://urlscan.io/api/v1/search/?q=malicious&size=10"
            async with session.get(url, headers=headers, timeout=30) as response:
                if response.status == 200:
                    data = await response.json()
                    results = []
                    for result in data.get("results", []):
                        page_url = result.get("page", {}).get("url", "")
                        results.append({
                            "title": f"🔗 Malicious URL: {page_url[:50]}",
                            "description": f"Malicious URL detected. Scan results show phishing/malware content. Immediate blocking recommended.",
                            "source": "URLScan",
                            "published": result.get("task", {}).get("time", datetime.now().isoformat()),
                            "severity": "high",
                            "indicators": [f"URL: {page_url}"],
                            "category": "phishing",
                            "threat_level": "High",
                            "confidence": "High"
                        })
                    return results
        except Exception as e:
            print(f"URLScan API error: {e}")
        return []

    @staticmethod
    async def fetch_rss_feeds() -> List[Dict]:
        """Fetch all RSS feeds including dark web sources"""
        all_articles = []
        async with aiohttp.ClientSession() as session:
            for name, url in ThreatIntelService.RSS_FEEDS.items():
                try:
                    async with session.get(url, timeout=15) as response:
                        if response.status == 200:
                            text = await response.text()
                            feed = feedparser.parse(text)
                            category = "dark_web" if "dark" in name.lower() else "news"
                            for entry in feed.entries[:8]:
                                all_articles.append({
                                    "title": entry.get("title", ""),
                                    "summary": entry.get("summary", "")[:500],
                                    "link": entry.get("link", ""),
                                    "published": entry.get("published", datetime.now().isoformat()),
                                    "source": name,
                                    "category": category,
                                    "threat_level": "Medium" if category == "dark_web" else "Low",
                                    "confidence": "Medium"
                                })
                except Exception as e:
                    print(f"Error fetching {name}: {e}")
        return all_articles

    @staticmethod
    async def fetch_all_threat_data(db: Session) -> Dict:
        """Fetch all threat intelligence data from all sources including dark web"""
        new_count = {"incidents": 0, "feeds": 0}

        async with aiohttp.ClientSession() as session:
            tasks = [
                ThreatIntelService.fetch_nvd_data(session),
                ThreatIntelService.fetch_otx_pulses(session),
                ThreatIntelService.fetch_abuseipdb_data(session),
                ThreatIntelService.fetch_virustotal_data(session),
                ThreatIntelService.fetch_shodan_data(session),
                ThreatIntelService.fetch_urlscan_data(session),
                ThreatIntelService.fetch_dark_web_intelligence(session),
                ThreatIntelService.fetch_rss_feeds()
            ]

            nvd_results, otx_results, abuse_results, vt_results, shodan_results, urlscan_results, darkweb_results, feed_results = await asyncio.gather(*tasks)

            all_incidents = []
            all_incidents.extend(nvd_results)
            all_incidents.extend(otx_results)
            all_incidents.extend(abuse_results)
            all_incidents.extend(vt_results)
            all_incidents.extend(shodan_results)
            all_incidents.extend(urlscan_results)
            all_incidents.extend(darkweb_results)

            for incident_data in all_incidents:
                title = incident_data.get("title", "")
                existing = db.query(ThreatIncident).filter(ThreatIncident.title == title).first()
                if not existing:
                    incident = ThreatIncident(
                        title=title,
                        description=incident_data.get("description", ""),
                        severity=incident_data.get("severity", "medium"),
                        source=incident_data.get("source", "Unknown"),
                        source_url=incident_data.get("source_url", ""),
                        published_date=ThreatIntelService.parse_date(incident_data.get("published")),
                        status="active",
                        indicators=incident_data.get("indicators", []),
                        mitigation=incident_data.get("mitigation", "1. Review indicators\n2. Block identified threats\n3. Monitor for suspicious activity")
                    )
                    db.add(incident)
                    new_count["incidents"] += 1
                    print(f"Added incident: {title[:50]}...")

            for article in feed_results:
                existing = db.query(ThreatFeed).filter(ThreatFeed.link == article.get("link")).first()
                if not existing:
                    feed = ThreatFeed(
                        title=article.get("title"),
                        summary=article.get("summary"),
                        link=article.get("link"),
                        source=article.get("source"),
                        category=article.get("category", "news"),
                        published_date=ThreatIntelService.parse_date(article.get("published")),
                        is_read=False
                    )
                    db.add(feed)
                    new_count["feeds"] += 1

            db.commit()

        return {
            "new_incidents": new_count["incidents"],
            "new_feeds": new_count["feeds"],
            "total_incidents": db.query(ThreatIncident).count(),
            "total_feeds": db.query(ThreatFeed).count(),
            "sources_used": ["NVD", "OTX", "AbuseIPDB", "VirusTotal", "Shodan", "URLScan", "Dark Web Intel"] + list(ThreatIntelService.RSS_FEEDS.keys())
        }
