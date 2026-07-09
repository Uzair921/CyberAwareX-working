"""
FeedAnalyzer — scrapes and analyzes threat feed articles.
Drop this file into: backend/app/services/feed_analyzer.py
"""
import re
import requests
from datetime import datetime
from typing import Dict, List
from bs4 import BeautifulSoup


# Common attack-type keywords
ATTACK_TYPES = {
    "ransomware": ["ransomware", "ransom", "encrypt", "locker"],
    "phishing": ["phish", "spear-phish", "credential harvest", "fake login"],
    "malware": ["malware", "trojan", "rat ", "backdoor", "dropper", "loader"],
    "ddos": ["ddos", "denial of service", "botnet flood"],
    "apt": ["apt", "advanced persistent", "nation-state", "state-sponsored"],
    "zero-day": ["zero-day", "0-day", "unpatched", "zeroday"],
    "supply-chain": ["supply chain", "third-party", "dependency"],
    "data-breach": ["data breach", "data leak", "exfiltrat", "stolen data"],
    "vulnerability": ["vulnerability", "cve-", "patch", "exploit"],
    "social-engineering": ["social engineer", "pretexting", "vishing", "smishing"],
}

SEVERITY_KEYWORDS = {
    "critical": ["critical", "emergency", "actively exploited", "mass exploitation", "zero-day", "worm"],
    "high": ["high", "widespread", "ransomware", "data breach", "nation-state", "apt"],
    "medium": ["medium", "moderate", "phishing", "malware campaign"],
    "low": ["low", "advisory", "patch available", "informational"],
}

INDUSTRY_KEYWORDS = {
    "financial": ["bank", "financial", "fintech", "payment", "cryptocurrency", "swift"],
    "healthcare": ["hospital", "healthcare", "medical", "patient", "health"],
    "government": ["government", "federal", "military", "defense", "nato", "agency"],
    "energy": ["energy", "power grid", "oil", "gas", "utility", "nuclear"],
    "technology": ["tech", "software", "cloud", "saas", "vendor", "developer"],
    "retail": ["retail", "ecommerce", "shopping", "consumer"],
    "education": ["university", "school", "education", "academic"],
    "telecom": ["telecom", "isp", "carrier", "5g", "network provider"],
}


def _safe_get(url: str, timeout: int = 20) -> str:
    """HTTP GET with sane headers; returns text or ''."""
    try:
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0 Safari/537.36"
            )
        }
        r = requests.get(url, headers=headers, timeout=timeout)
        r.raise_for_status()
        return r.text
    except Exception:
        return ""


def _extract_text(html: str) -> str:
    """Strip tags, scripts, styles → plain text."""
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "header", "aside"]):
        tag.decompose()
    # Try article/main body first
    body = (
        soup.find("article")
        or soup.find("main")
        or soup.find(class_=re.compile(r"(article|content|post|entry|body)", re.I))
        or soup.body
    )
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
    domains = list(set(re.findall(r'\b(?:[a-zA-Z0-9-]+\.)+(?:com|net|org|io|ru|cn|tk|xyz|top|info|biz|co)\b', t, re.I)))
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


def _extract_affected(text: str) -> List[str]:
    """Extract org/product names (simple heuristic: capitalized noun phrases)."""
    matches = re.findall(r'\b([A-Z][a-z]+ (?:[A-Z][a-z]+ )?(?:Corporation|Inc\.|Ltd\.|LLC|Group|Systems|Networks|Bank|Healthcare|University|Government|Ministry))', text)
    return list(set(matches))[:10]


def _extract_mitre(text: str) -> List[Dict]:
    """Pull MITRE ATT&CK technique IDs and map to known names."""
    KNOWN = {
        "T1566": "Phishing", "T1059": "Command & Scripting Interpreter",
        "T1055": "Process Injection", "T1027": "Obfuscated Files",
        "T1486": "Data Encrypted for Impact", "T1078": "Valid Accounts",
        "T1190": "Exploit Public-Facing App", "T1133": "External Remote Services",
        "T1071": "App Layer Protocol", "T1562": "Impair Defenses",
        "T1036": "Masquerading", "T1003": "OS Credential Dumping",
        "T1021": "Remote Services", "T1083": "File & Dir Discovery",
        "T1082": "System Info Discovery",
    }
    ids = list(set(re.findall(r'\bT\d{4}(?:\.\d{3})?\b', text)))
    result = []
    for tid in ids[:8]:
        base = tid[:5]
        result.append({"id": tid, "name": KNOWN.get(base, "Unknown Technique"), "url": f"https://attack.mitre.org/techniques/{base}/"})
    return result


def _extract_key_points(text: str) -> List[str]:
    """Heuristic: sentences with high-signal words."""
    SIGNALS = ["ransomware", "vulnerability", "exploit", "attack", "breach", "malware",
               "phishing", "cve", "patch", "critical", "zero-day", "stolen", "compromise"]
    sentences = re.split(r'(?<=[.!?])\s+', text)
    scored = [(s.strip(), sum(s.lower().count(sig) for sig in SIGNALS)) for s in sentences if len(s.strip()) > 40]
    top = sorted(scored, key=lambda x: -x[1])[:6]
    return [s for s, _ in top if s]


def _extract_related_links(soup_or_text) -> List[Dict]:
    """Extract <a> hrefs if soup available, else regex."""
    if isinstance(soup_or_text, str):
        urls = re.findall(r'https?://[^\s<>"\']{20,}', soup_or_text)
        return [{"url": u, "text": u[:60]} for u in list(set(urls))[:5]]
    links = []
    for a in soup_or_text.find_all("a", href=True)[:10]:
        href = a["href"]
        if href.startswith("http") and len(href) > 20:
            links.append({"url": href, "text": a.get_text(strip=True)[:80]})
    return links[:5]


class FeedAnalyzer:
    """
    Primary entry point: FeedAnalyzer.analyze_feed_content(url) → Dict
    """

    @staticmethod
    def analyze_feed_content(url: str) -> Dict:
        html = _safe_get(url)
        if not html:
            return {
                "success": False,
                "error": "Could not fetch article",
                "analysis": _build_empty_analysis(url),
            }

        try:
            soup = BeautifulSoup(html, "html.parser")
            title_tag = soup.find("title")
            title = title_tag.get_text(strip=True) if title_tag else ""

            text = _extract_text(html)
            if len(text) < 100:
                text = soup.get_text(" ", strip=True)

            content_preview = text[:5000]
            full_text = title + " " + text

            iocs = _extract_iocs(full_text)
            attack_type = _detect_attack_type(full_text)
            severity = _detect_severity(full_text, title)
            industries = _detect_industries(full_text)
            affected = _extract_affected(text)
            mitre = _extract_mitre(full_text)
            key_points = _extract_key_points(text)
            related_links = _extract_related_links(soup)

            # Build mitigation steps based on attack type
            mitigations = _generate_mitigations(attack_type["primary"], iocs)

            # Word count / read time
            words = len(text.split())
            read_minutes = max(1, words // 200)

            # Confidence heuristic
            ioc_count = sum(len(v) for v in iocs.values())
            confidence = "high" if ioc_count > 5 or len(mitre) > 2 else "medium" if ioc_count > 0 else "low"

            return {
                "success": True,
                "analysis": {
                    "title": title,
                    "summary": content_preview[:600],
                    "full_text_preview": content_preview[:2000],
                    "word_count": words,
                    "read_time_minutes": read_minutes,
                    "date": datetime.now().strftime("%Y-%m-%d"),
                    "severity": severity,
                    "confidence": confidence,
                    "attack_type": attack_type,
                    "target_industry": industries or ["General"],
                    "affected_entities": affected,
                    "iocs": iocs,
                    "mitre_techniques": mitre,
                    "key_points": key_points,
                    "mitigation": mitigations,
                    "related_links": related_links,
                    "root_cause": _infer_root_cause(attack_type["primary"], full_text),
                    "ioc_count": ioc_count,
                    "threat_score": _compute_threat_score(severity, ioc_count, len(mitre)),
                    "attack_patterns": attack_type["all"][:5],
                },
            }

        except Exception as e:
            return {
                "success": False,
                "error": str(e),
                "analysis": _build_empty_analysis(url),
            }


def _build_empty_analysis(url: str) -> Dict:
    return {
        "title": url,
        "summary": "Content could not be analyzed.",
        "severity": "unknown",
        "confidence": "low",
        "attack_type": {"primary": "Unknown", "all": []},
        "target_industry": [],
        "affected_entities": [],
        "iocs": {"ips": [], "domains": [], "urls": [], "hashes": [], "cves": [], "emails": []},
        "mitre_techniques": [],
        "key_points": [],
        "mitigation": [],
        "related_links": [],
        "root_cause": "Not available",
        "ioc_count": 0,
        "threat_score": 0,
        "attack_patterns": [],
        "word_count": 0,
        "read_time_minutes": 0,
    }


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
            "Enable anti-ransomware protection in endpoint security tools",
        ],
        "Phishing": [
            "Block sender domains and IPs in email gateway",
            "Enable multi-factor authentication on all accounts",
            "Run targeted phishing awareness training for staff",
            "Enable DMARC, DKIM, and SPF validation",
        ],
        "Malware": [
            "Block identified file hashes in endpoint security",
            "Search for persistence mechanisms (registry, scheduled tasks)",
            "Analyze sandbox detonation of identified samples",
        ],
        "Zero Day": [
            "Apply virtual patches via WAF or IPS until official patch is released",
            "Restrict access to affected systems where possible",
            "Enable enhanced logging on affected systems",
        ],
        "Apt": [
            "Conduct full threat hunt across the environment",
            "Review privileged account usage and lateral movement logs",
            "Engage incident response team immediately",
        ],
    }
    extras = specific.get(attack_type, [])
    if iocs.get("ips"):
        extras.append(f"Block {len(iocs['ips'])} identified malicious IP(s) at the network perimeter")
    if iocs.get("domains"):
        extras.append(f"Sinkhole or block {len(iocs['domains'])} identified domain(s) in DNS")
    if iocs.get("hashes"):
        extras.append(f"Blacklist {len(iocs['hashes'])} file hash(es) in endpoint security platform")
    return (extras + base)[:8]


def _infer_root_cause(attack_type: str, text: str) -> str:
    tl = text.lower()
    if "unpatched" in tl or "patch" in tl:
        return "Unpatched software or missing security update enabled the attack vector."
    if "phish" in tl or "credential" in tl:
        return "User credentials compromised via phishing or social engineering."
    if "misconfigur" in tl or "exposed" in tl or "public-facing" in tl:
        return "Misconfigured or internet-exposed service exploited by threat actor."
    if "supply chain" in tl or "third-party" in tl:
        return "Compromised third-party or supply chain component introduced malicious code."
    if "zero-day" in tl or "0-day" in tl:
        return "Previously unknown (zero-day) vulnerability exploited before patch availability."
    return f"Threat actor leveraged {attack_type.lower() or 'unknown'} techniques to gain initial access."


def _compute_threat_score(severity: str, ioc_count: int, mitre_count: int) -> int:
    base = {"critical": 85, "high": 65, "medium": 40, "low": 20}.get(severity, 30)
    score = base + min(ioc_count * 2, 10) + min(mitre_count * 3, 5)
    return min(score, 100)
