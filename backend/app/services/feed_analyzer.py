import re
import requests
from datetime import datetime
from typing import Dict, List
from bs4 import BeautifulSoup

ATTACK_TYPES = {
    "ransomware": ["ransomware", "ransom", "encrypt", "locker"],
    "phishing": ["phish", "spear-phish", "credential harvest", "fake login"],
    "malware": ["malware", "trojan", "rat", "backdoor", "dropper", "loader"],
    "ddos": ["ddos", "denial of service", "botnet flood"],
    "apt": ["apt", "advanced persistent", "nation-state", "state-sponsored"],
    "zero-day": ["zero-day", "0-day", "unpatched", "zeroday"],
    "data-breach": ["data breach", "data leak", "exfiltrat", "stolen data"],
    "vulnerability": ["vulnerability", "cve-", "patch", "exploit"],
}

SEVERITY_KEYWORDS = {
    "critical": ["critical", "emergency", "actively exploited", "mass exploitation", "zero-day"],
    "high": ["high", "widespread", "ransomware", "data breach", "nation-state"],
    "medium": ["medium", "moderate", "phishing", "malware campaign"],
    "low": ["low", "advisory", "patch available", "informational"],
}

INDUSTRY_KEYWORDS = {
    "financial": ["bank", "financial", "fintech", "payment", "cryptocurrency"],
    "healthcare": ["hospital", "healthcare", "medical", "patient", "health"],
    "government": ["government", "federal", "military", "defense", "agency"],
    "energy": ["energy", "power grid", "oil", "gas", "utility"],
    "technology": ["tech", "software", "cloud", "saas", "vendor", "developer"],
}

def _safe_get(url: str, timeout: int = 20) -> str:
    try:
        headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
        r = requests.get(url, headers=headers, timeout=timeout)
        r.raise_for_status()
        return r.text
    except Exception:
        return ""

def _extract_text(html: str) -> str:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "header", "aside"]):
        tag.decompose()
    body = soup.find("article") or soup.find("main") or soup.body
    if body:
        paragraphs = body.find_all("p")
        text = " ".join(p.get_text(" ", strip=True) for p in paragraphs if len(p.get_text()) > 40)
        if len(text) > 200:
            return text
    return soup.get_text(" ", strip=True)

def _extract_iocs(text: str) -> Dict[str, List[str]]:
    t = text
    ips = list(set(re.findall(r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b', t)))
    ips = [ip for ip in ips if not ip.startswith(("0.", "127.", "255.", "192.168.", "10.", "172."))]
    domains = list(set(re.findall(r'\b(?:[a-zA-Z0-9-]+\.)+(?:com|net|org|io|ru|cn|tk|xyz|top)\b', t, re.I)))
    urls = list(set(re.findall(r'https?://[^\s<>"\'{}|\\^`\[\]]{10,}', t)))
    md5s = ["MD5:" + h for h in set(re.findall(r'\b[a-fA-F0-9]{32}\b', t))]
    sha1s = ["SHA1:" + h for h in set(re.findall(r'\b[a-fA-F0-9]{40}\b', t))]
    sha256s = ["SHA256:" + h for h in set(re.findall(r'\b[a-fA-F0-9]{64}\b', t))]
    cves = list(set(re.findall(r'CVE-\d{4}-\d{4,7}', t, re.I)))
    emails = list(set(re.findall(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b', t)))
    return {
        "ips": ips[:20],
        "domains": [d for d in domains if d not in urls][:20],
        "urls": urls[:10],
        "hashes": (md5s + sha1s + sha256s)[:20],
        "cves": cves[:15],
        "emails": emails[:10],
    }

def _detect_attack_type(text: str) -> Dict:
    tl = text.lower()
    found = {}
    for atype, kws in ATTACK_TYPES.items():
        score = sum(tl.count(kw) for kw in kws)
        if score:
            found[atype] = score
    if not found:
        return {"primary": "Unknown", "all": []}
    ranked = sorted(found.items(), key=lambda x: -x[1])
    return {"primary": ranked[0][0].replace("-", " ").title(), "all": [r[0] for r in ranked]}

def _detect_severity(text: str, title: str = "") -> str:
    combined = (title + " " + text).lower()
    for sev, kws in SEVERITY_KEYWORDS.items():
        if any(kw in combined for kw in kws):
            return sev
    return "medium"

def _detect_industries(text: str) -> List[str]:
    tl = text.lower()
    return [ind for ind, kws in INDUSTRY_KEYWORDS.items() if any(kw in tl for kw in kws)]

def _extract_key_points(text: str) -> List[str]:
    SIGNALS = ["ransomware", "vulnerability", "exploit", "attack", "breach", "malware", "phishing", "cve", "patch", "critical", "zero-day"]
    sentences = re.split(r'(?<=[.!?])\s+', text)
    scored = [(s.strip(), sum(s.lower().count(sig) for sig in SIGNALS)) for s in sentences if len(s.strip()) > 40]
    top = sorted(scored, key=lambda x: -x[1])[:6]
    return [s for s, _ in top if s]

def _generate_mitigations(attack_type: str, iocs: Dict) -> List[str]:
    base = [
        "Monitor for indicators listed in the IOC section",
        "Apply vendor patches and security advisories immediately",
        "Review firewall and IDS/IPS rules for coverage",
        "Ensure endpoint detection and response (EDR) is up to date",
    ]
    specific = {
        "Ransomware": [
            "Isolate affected systems immediately from the network",
            "Verify and test offline backups before attempting recovery",
            "Block C2 IPs/domains at the perimeter firewall",
        ],
        "Phishing": [
            "Block sender domains and IPs in email gateway",
            "Enable multi-factor authentication on all accounts",
            "Run targeted phishing awareness training for staff",
        ],
        "Malware": [
            "Block identified file hashes in endpoint security",
            "Search for persistence mechanisms (registry, scheduled tasks)",
        ],
    }
    extras = specific.get(attack_type, [])
    if iocs.get("ips"):
        extras.append(f"Block {len(iocs['ips'])} identified malicious IP(s)")
    if iocs.get("domains"):
        extras.append(f"Sinkhole or block {len(iocs['domains'])} identified domain(s)")
    return (extras + base)[:8]

def _compute_threat_score(severity: str, ioc_count: int) -> int:
    base = {"critical": 85, "high": 65, "medium": 40, "low": 20}.get(severity, 30)
    return min(base + min(ioc_count * 2, 15), 100)

class FeedAnalyzer:
    @staticmethod
    def analyze_feed_content(url: str) -> Dict:
        html = _safe_get(url)
        if not html:
            return {"success": False, "error": "Could not fetch article", "analysis": {}}

        try:
            soup = BeautifulSoup(html, "html.parser")
            title_tag = soup.find("title")
            title = title_tag.get_text(strip=True) if title_tag else ""

            text = _extract_text(html)
            if len(text) < 100:
                text = soup.get_text(" ", strip=True)

            full_text = title + " " + text
            iocs = _extract_iocs(full_text)
            attack_type = _detect_attack_type(full_text)
            severity = _detect_severity(full_text, title)
            industries = _detect_industries(full_text)
            key_points = _extract_key_points(text)
            mitigations = _generate_mitigations(attack_type["primary"], iocs)
            ioc_count = sum(len(v) for v in iocs.values())
            confidence = "high" if ioc_count > 5 else "medium" if ioc_count > 0 else "low"
            threat_score = _compute_threat_score(severity, ioc_count)

            return {
                "success": True,
                "analysis": {
                    "title": title,
                    "summary": text[:600],
                    "full_text_preview": text[:2000],
                    "word_count": len(text.split()),
                    "read_time_minutes": max(1, len(text.split()) // 200),
                    "date": datetime.now().strftime("%Y-%m-%d"),
                    "severity": severity,
                    "confidence": confidence,
                    "attack_type": attack_type,
                    "target_industry": industries or ["General"],
                    "affected_entities": [],
                    "iocs": iocs,
                    "mitre_techniques": [],
                    "key_points": key_points,
                    "mitigation": mitigations,
                    "related_links": [],
                    "root_cause": "Not identified",
                    "ioc_count": ioc_count,
                    "threat_score": threat_score,
                    "attack_patterns": attack_type["all"][:5],
                },
            }
        except Exception as e:
            return {"success": False, "error": str(e), "analysis": {}}
