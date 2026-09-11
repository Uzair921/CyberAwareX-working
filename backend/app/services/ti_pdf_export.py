"""Defend Core One — professional dark-theme TI PDF (GUI-parity content)."""
from __future__ import annotations
import io
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, Flowable,
)
from reportlab.lib import colors
from reportlab.pdfgen import canvas as pdfcanvas

BRAND = "Defend Core One"

# Dashboard-like dark palette
NAVY = colors.HexColor("#0B1220")
CARD = colors.HexColor("#111827")
BORDER = colors.HexColor("#1F2937")
TEXT = colors.HexColor("#E5E7EB")
MUTED = colors.HexColor("#94A3B8")
ACCENT = colors.HexColor("#3B82F6")
HIGH = colors.HexColor("#EF4444")
MED = colors.HexColor("#F59E0B")
LOW = colors.HexColor("#22C55E")
WHITE = colors.white


def strip_html(text: Any) -> str:
    if not text:
        return ""
    t = str(text)
    t = re.sub(r"(?is)<script[^>]*>.*?</script>", " ", t)
    t = re.sub(r"(?is)<style[^>]*>.*?</style>", " ", t)
    t = re.sub(r"(?is)<noscript[^>]*>.*?</noscript>", " ", t)
    t = re.sub(r"<br\s*/?>", "\n", t, flags=re.I)
    t = re.sub(r"</p>", "\n\n", t, flags=re.I)
    t = re.sub(r"</h[1-6]>", "\n\n", t, flags=re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    ents = {
        "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"',
        "&#8217;": "'", "&#8220;": '"', "&#8221;": '"', "&#8230;": "…",
        "&#39;": "'", "&rsquo;": "'", "&ldquo;": '"', "&rdquo;": '"',
    }
    for a, b in ents.items():
        t = t.replace(a, b)
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def esc(text: Any, limit: int = 12000) -> str:
    t = strip_html(text) if text is not None else "—"
    if not t:
        t = "—"
    t = t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    t = t.replace("\n", "<br/>")
    return t[:limit] + ("…" if len(strip_html(text) or "") > limit else "")


def fetch_article_text(url: str, timeout: int = 15) -> str:
    if not url or not str(url).startswith("http"):
        return ""
    try:
        import urllib.request
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (compatible; DefendCoreOne/1.0; +security-research)",
                "Accept": "text/html,application/xhtml+xml",
            },
        )
        with urllib.request.urlopen(req, timeout=timeout) as r:
            html = r.read().decode("utf-8", errors="ignore")
        # prefer <article> then main then body
        m = re.search(r"(?is)<article[^>]*>(.*?)</article>", html)
        if not m:
            m = re.search(r"(?is)<main[^>]*>(.*?)</main>", html)
        chunk = m.group(1) if m else html
        text = strip_html(chunk)
        # drop nav noise
        if len(text) > 500:
            return text[:20000]
        return strip_html(html)[:20000]
    except Exception:
        return ""


def enrich(title: str, body: str, source: str = "") -> Dict[str, Any]:
    text = f"{title}\n{body}"
    low = text.lower()

    attack = "news"
    for label, keys in [
        ("Ransomware", ["ransomware", "lockbit"]),
        ("Phishing", ["phish", "spearphish"]),
        ("Vulnerability", ["cve-", "vulnerability", "exploit", "cvss", "patch", "unpatched"]),
        ("Malware", ["malware", "trojan", "backdoor", "web shell", "cyclops"]),
        ("APT", ["apt", "nation-state", "sandworm", "state-sponsored"]),
    ]:
        if any(k in low for k in keys):
            attack = label
            break

    score = 20
    if re.search(r"cve-\d{4}-\d+", low):
        score += 25
    if any(k in low for k in ["critical", "cvss score of 10", "cvss of 10", "actively tracking the exploitation", "in the wild"]):
        score += 35
    if any(k in low for k in ["authentication bypass", "remote code", "root access", "rce"]):
        score += 20
    if any(k in low for k in ["ransomware", "apt", "sandworm"]):
        score += 10
    score = max(0, min(100, score))

    if score >= 85:
        severity, conf = "critical", "medium"
    elif score >= 65:
        severity, conf = "high", "medium"
    elif score >= 40:
        severity, conf = "medium", "medium"
    else:
        severity, conf = "low", "low"

    sectors = []
    for s, keys in [
        ("government", ["federal", "government", "cisa"]),
        ("energy", ["energy", "ot ", "scada"]),
        ("technology", ["technology", "software", "firewall", "cisco"]),
        ("defense", ["defense", "military"]),
        ("finance", ["bank", "financial"]),
    ]:
        if any(k in low for k in keys):
            sectors.append(s)
    affected = ", ".join(sectors) if sectors else "General"

    # sentences for key points — prefer longer informative ones
    sentences = re.split(r"(?<=[.!?])\s+", strip_html(body))
    sentences = [s.strip() for s in sentences if len(s.strip()) > 50]
    # boost CVE sentences
    key_points = sorted(sentences, key=lambda s: (0 if "CVE-" in s else 1, -len(s)))[:8]
    what = " ".join(sentences[:4]) if sentences else strip_html(body)[:1200]
    simple = (
        f"This is a {severity}-severity {attack} threat targeting {affected} sectors. "
        f"{'Active exploitation reported — patch immediately.' if score >= 65 else 'Monitoring recommended.'}"
    )

    cves = list(dict.fromkeys(re.findall(r"CVE-\d{4}-\d{4,7}", text, re.I)))
    ips = list(dict.fromkeys(re.findall(r"\b(?:\d{1,3}\.){3}\d{1,3}\b", text)))
    sha256 = list(dict.fromkeys(re.findall(r"\b[A-Fa-f0-9]{64}\b", text)))
    sha1 = list(dict.fromkeys(re.findall(r"\b[A-Fa-f0-9]{40}\b", text)))
    md5 = list(dict.fromkeys(re.findall(r"\b[A-Fa-f0-9]{32}\b", text)))
    # filter md5 that are substrings of sha
    md5 = [h for h in md5 if not any(h.lower() in s.lower() for s in sha256 + sha1)]

    patterns = []
    for p, keys in [
        ("vulnerability", ["cve", "vulnerab", "exploit"]),
        ("malware", ["malware", "web shell", "trojan"]),
        ("ransomware", ["ransomware"]),
        ("apt", ["apt", "state-sponsored", "sandworm"]),
        ("data-breach", ["exfiltrat", "credential"]),
    ]:
        if any(k in low for k in keys):
            patterns.append(p)

    mitigations = [
        "Apply vendor patches and security advisories immediately",
        "Prioritize remediation for actively exploited CVEs",
        "Monitor for indicators listed in the IOC section",
        "Review firewall and IDS/IPS rules for coverage",
        "Ensure endpoint detection and response (EDR) is up to date",
        "Restrict management interfaces (e.g. FMC) from public exposure",
    ]

    return {
        "severity": severity,
        "attack_type": attack,
        "threat_score": score,
        "confidence": conf,
        "simple_words": simple,
        "what_happened": what,
        "key_points": key_points,
        "affected": affected,
        "root_cause": "Not identified",
        "attack_patterns": patterns or [attack.lower()],
        "indicators": {
            "CVEs": cves[:30],
            "IPs": ips[:30],
            "SHA256": [f"SHA256:{h}" for h in sha256[:30]],
            "SHA1": [f"SHA1:{h}" for h in sha1[:15]],
            "MD5": [f"MD5:{h}" for h in md5[:15]],
        },
        "mitigations": mitigations,
        "full_text": strip_html(body)[:18000],
    }


class DarkBackground(Flowable):
    """Full-page dark paint via onPage instead."""
    pass


def _styles():
    s = getSampleStyleSheet()
    s.add(ParagraphStyle("H1", fontSize=16, leading=20, textColor=TEXT, fontName="Helvetica-Bold", spaceAfter=4))
    s.add(ParagraphStyle("Sub", fontSize=8, leading=11, textColor=MUTED, spaceAfter=8))
    s.add(ParagraphStyle("H2", fontSize=10, leading=13, textColor=ACCENT, fontName="Helvetica-Bold", spaceBefore=10, spaceAfter=4))
    s.add(ParagraphStyle("Body", fontSize=8.5, leading=11.5, textColor=TEXT))
    s.add(ParagraphStyle("Small", fontSize=8, leading=10.5, textColor=MUTED))
    s.add(ParagraphStyle("CardL", fontSize=6.5, textColor=MUTED, fontName="Helvetica-Bold"))
    s.add(ParagraphStyle("CardV", fontSize=9, textColor=TEXT, fontName="Helvetica-Bold"))
    s.add(ParagraphStyle("Brand", fontSize=8, textColor=WHITE, fontName="Helvetica-Bold"))
    return s


def _on_page(canv: pdfcanvas.Canvas, doc):
    canv.saveState()
    # dark background
    canv.setFillColor(NAVY)
    canv.rect(0, 0, A4[0], A4[1], fill=1, stroke=0)
    # top bar
    canv.setFillColor(colors.HexColor("#020617"))
    canv.rect(0, A4[1] - 15 * mm, A4[0], 15 * mm, fill=1, stroke=0)
    canv.setFillColor(ACCENT)
    canv.rect(0, A4[1] - 15 * mm, 3 * mm, 15 * mm, fill=1, stroke=0)
    canv.setFillColor(WHITE)
    canv.setFont("Helvetica-Bold", 9)
    canv.drawString(10 * mm, A4[1] - 9.5 * mm, BRAND)
    canv.setFont("Helvetica", 8)
    canv.setFillColor(MUTED)
    canv.drawString(52 * mm, A4[1] - 9.5 * mm, "Threat Intelligence Report")
    # footer
    canv.setFillColor(MUTED)
    canv.setFont("Helvetica", 7)
    canv.drawString(10 * mm, 8 * mm, datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"))
    canv.drawRightString(A4[0] - 10 * mm, 8 * mm, f"Page {doc.page}")
    canv.restoreState()


def _metric_cards(st, sev, attack, score, conf):
    def card(label, value):
        t = Table([
            [Paragraph(label.upper(), st["CardL"])],
            [Paragraph(esc(value, 32), st["CardV"])],
        ], colWidths=[42 * mm])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), CARD),
            ("BOX", (0, 0), (-1, -1), 0.6, BORDER),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        return t
    row = Table([[card("Severity", sev), card("Attack type", attack),
                 card("Threat score", score), card("Confidence", conf)]],
                colWidths=[46 * mm] * 4)
    row.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 1), ("RIGHTPADDING", (0, 0), (-1, -1), 1)]))
    return row


def build_feed_pdf(title: str, meta: Dict, analysis: Dict) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        leftMargin=12 * mm, rightMargin=12 * mm,
        topMargin=20 * mm, bottomMargin=14 * mm,
    )
    st = _styles()
    story: List[Any] = []

    story.append(Paragraph(esc(title, 220), st["H1"]))
    story.append(Paragraph(
        esc(f"{meta.get('source')} · {meta.get('published')} · {meta.get('category')}", 200),
        st["Sub"],
    ))
    story.append(HRFlowable(width="100%", thickness=1.2, color=ACCENT, spaceAfter=8))

    story.append(_metric_cards(
        st,
        analysis.get("severity") or "—",
        analysis.get("attack_type") or "—",
        str(analysis.get("threat_score") if analysis.get("threat_score") is not None else "—"),
        analysis.get("confidence") or "—",
    ))
    story.append(Spacer(1, 8))

    def add_section(heading: str, body: str = None, bullets: List[str] = None):
        story.append(Paragraph(esc(heading), st["H2"]))
        if body:
            story.append(Paragraph(esc(body, 14000), st["Body"]))
            story.append(Spacer(1, 3))
        for b in (bullets or [])[:40]:
            story.append(Paragraph(f"• {esc(b, 700)}", st["Small"]))

    add_section("In simple words", analysis.get("simple_words"))
    add_section("What happened", analysis.get("what_happened"))
    add_section("Context", bullets=[
        f"When: {meta.get('published') or '—'}",
        f"Affected: {analysis.get('affected') or '—'}",
        f"Root cause: {analysis.get('root_cause') or 'Not identified'}",
        f"Source URL: {meta.get('url') or '—'}",
    ])
    add_section("Key points", bullets=analysis.get("key_points") or [])
    add_section("Full report / article extract", analysis.get("full_text"))

    inds = analysis.get("indicators") or {}
    ioc_lines = []
    if isinstance(inds, dict):
        for k, vals in inds.items():
            for v in (vals or [])[:25]:
                ioc_lines.append(f"{k}: {v}")
    add_section("Indicators (IOCs)", bullets=ioc_lines or ["None extracted"])
    add_section("Attack patterns", bullets=analysis.get("attack_patterns") or [])
    add_section("Mitigation / recommendations", bullets=analysis.get("mitigations") or [])

    # source table dark
    story.append(Paragraph("Source details", st["H2"]))
    rows = []
    for k, v in [
        ("Source", meta.get("source")),
        ("Category", meta.get("category")),
        ("Published", meta.get("published")),
        ("URL", meta.get("url")),
        ("Generated", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")),
        ("Platform", BRAND),
    ]:
        rows.append([
            Paragraph(f"<b>{esc(k)}</b>", st["Small"]),
            Paragraph(esc(v), st["Body"]),
        ])
    tbl = Table(rows, colWidths=[32 * mm, 150 * mm])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), CARD),
        ("BACKGROUND", (1, 0), (1, -1), colors.HexColor("#0F172A")),
        ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
        ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(tbl)

    doc.build(story, onFirstPage=_on_page, onLaterPages=_on_page)
    return buf.getvalue()


def feed_report(feed: Any, analysis: Optional[Dict] = None) -> bytes:
    title = getattr(feed, "title", None) or (feed.get("title") if isinstance(feed, dict) else "Feed")
    def g(*keys, default=""):
        for k in keys:
            v = feed.get(k) if isinstance(feed, dict) else getattr(feed, k, None)
            if v:
                return v
        return default

    summary = g("summary", "description")
    content = g("content", "body", "full_text")
    url = g("source_url", "url", "link")
    remote = fetch_article_text(str(url)) if url else ""
    # longest body wins
    candidates = [str(x) for x in (content, summary, remote) if x]
    body = max(candidates, key=len) if candidates else ""
    if remote and len(remote) > len(body):
        body = remote
    elif remote and remote not in body:
        body = f"{body}\n\n{remote}" if body else remote

    base = enrich(str(title), body, str(g("source")))
    if analysis:
        for k, v in analysis.items():
            if v not in (None, "", [], "—"):
                base[k] = v
    if len(str(base.get("full_text") or "")) < 100 and body:
        base["full_text"] = strip_html(body)[:18000]

    meta = {
        "source": g("source", default="—"),
        "category": g("category", default="news"),
        "published": str(g("published_date", "published", default="—")),
        "url": str(url or "—"),
    }
    return build_feed_pdf(str(title), meta, base)


def build_pdf(title: str, sections: List[Dict[str, Any]]) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=12 * mm, rightMargin=12 * mm, topMargin=20 * mm, bottomMargin=14 * mm)
    st = _styles()
    story = [Paragraph(esc(title), st["H1"]), Spacer(1, 6)]
    for sec in sections:
        if sec.get("heading"):
            story.append(Paragraph(esc(sec["heading"]), st["H2"]))
        if sec.get("body"):
            story.append(Paragraph(esc(sec["body"]), st["Body"]))
        for b in (sec.get("bullets") or [])[:80]:
            story.append(Paragraph(f"• {esc(b, 500)}", st["Small"]))
        if sec.get("rows"):
            data = [[Paragraph(f"<b>{esc(k)}</b>", st["Small"]), Paragraph(esc(v), st["Small"])] for k, v in sec["rows"]]
            t = Table(data, colWidths=[40 * mm, 135 * mm])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (0, -1), CARD),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("TEXTCOLOR", (0, 0), (-1, -1), TEXT),
            ]))
            story.append(t)
    doc.build(story, onFirstPage=_on_page, onLaterPages=_on_page)
    return buf.getvalue()


def ioc_list_report(iocs: List[Dict], meta: Optional[Dict] = None) -> bytes:
    bullets = [f"{i.get('indicator')} | {i.get('type')} | {i.get('source')}" for i in iocs[:500]]
    return build_pdf("IOC Intelligence Report", [
        {"heading": "Indicators", "bullets": bullets},
    ])


def cve_list_report(items: List[Dict], meta: Optional[Dict] = None) -> bytes:
    bullets = [f"{c.get('cve_id') or c.get('title')} | {c.get('severity')} | {c.get('source')}" for c in items[:400]]
    return build_pdf("Vulnerability Intelligence Report", [{"heading": "CVEs", "bullets": bullets}])


def apt_report(actor: Any) -> bytes:
    if isinstance(actor, dict):
        get = lambda k, d="—": actor.get(k) if actor.get(k) not in (None, []) else d
    else:
        get = lambda k, d="—": getattr(actor, k, None) or d
    techs = get("techniques") if get("techniques") != "—" else []
    soft = get("associated_malware") if get("associated_malware") != "—" else []
    if not isinstance(techs, list):
        techs = []
    if not isinstance(soft, list):
        soft = []
    return build_pdf(f"APT Profile — {get('name')}", [
        {"heading": "Profile", "rows": [
            ("Name", get("name")), ("MITRE", get("mitre_group_id") or get("mitre_id")),
            ("Origin", get("origin")), ("Status", get("status")),
        ]},
        {"heading": "Description", "body": get("description_clean") or get("description")},
        {"heading": "Techniques", "bullets": [
            (f"{t.get('id','')} {t.get('name',t)}" if isinstance(t, dict) else str(t)) for t in techs[:60]
        ]},
        {"heading": "Software", "bullets": [
            (s.get("name") if isinstance(s, dict) else str(s)) for s in soft[:40]
        ]},
    ])
