import io
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.utils.security import get_current_active_user
from app.models.user import User

def _fetch_article_text(url: str, timeout: int = 12) -> str:
    if not url or not str(url).startswith("http"):
        return ""
    try:
        import urllib.request
        req = urllib.request.Request(url, headers={"User-Agent": "DefendCoreOne/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            html = r.read().decode("utf-8", errors="ignore")
        # crude main text
        import re
        html = re.sub(r"(?is)<script[^>]*>.*?</script>", " ", html)
        html = re.sub(r"(?is)<style[^>]*>.*?</style>", " ", html)
        text = re.sub(r"<[^>]+>", " ", html)
        text = re.sub(r"\s+", " ", text).strip()
        return text[:15000]
    except Exception:
        return ""


from app.services.ti_pdf_export import (
    feed_report, ioc_list_report, cve_list_report, apt_report,
)

router = APIRouter(prefix="/api/v1/threat-intel/export", tags=["TI Export"])


def _pdf(data: bytes, filename: str):
    return StreamingResponse(
        io.BytesIO(data),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/feed/{feed_id}")
def export_feed_pdf(feed_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_active_user)):
    from app.models.threat_intel import ThreatFeed  # adjust import if needed
    row = db.query(ThreatFeed).filter(ThreatFeed.id == feed_id).first()
    if not row:
        raise HTTPException(404, "Feed not found")
    analysis = {}
    # Prefer stored analysis JSON if column exists
    for attr in ("analysis_json", "analysis", "meta_json", "enriched_json"):
        if hasattr(row, attr) and getattr(row, attr):
            raw = getattr(row, attr)
            if isinstance(raw, dict):
                analysis = raw
            break
    # Heuristic enrichment from text (matches UI-ish fields)
    text = " ".join(filter(None, [
        str(getattr(row, "title", "") or ""),
        str(getattr(row, "summary", "") or ""),
        str(getattr(row, "content", "") or ""),
        str(getattr(row, "description", "") or ""),
    ]))
    import re
    ips = re.findall(r"\b(?:\d{1,3}\.){3}\d{1,3}\b", text)
    cves = re.findall(r"CVE-\d{4}-\d{4,7}", text, re.I)
    if not analysis.get("indicators"):
        analysis["indicators"] = {"IPs": list(dict.fromkeys(ips))[:20], "CVEs": list(dict.fromkeys(cves))[:20]}
    if not analysis.get("severity"):
        analysis["severity"] = getattr(row, "severity", None) or "—"
    # full text fallback: summary is often the only body stored
    if not getattr(row, "content", None):
        try:
            row.content = getattr(row, "summary", None)
        except Exception:
            pass
    pdf = feed_report(row, analysis=analysis)
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in (row.title or "feed")[:40])
    return _pdf(pdf, f"feed_{safe}.pdf")


@router.get("/apt/{group_id}")
def export_apt_pdf(group_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_active_user)):
    from app.models.threat_actor import ThreatActor
    row = db.query(ThreatActor).filter(ThreatActor.id == group_id).first()
    if not row:
        raise HTTPException(404, "APT not found")
    data = {
        "name": row.name,
        "mitre_id": row.mitre_id,
        "mitre_group_id": getattr(row, "mitre_group_id", None),
        "origin": row.origin,
        "status": row.status,
        "aliases": row.aliases or [],
        "description": row.description,
        "description_clean": getattr(row, "description_clean", None),
        "techniques": row.techniques or [],
        "associated_malware": row.associated_malware or [],
    }
    pdf = apt_report(data)
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in (row.name or "apt")[:40])
    return _pdf(pdf, f"apt_{safe}.pdf")


@router.get("/iocs")
def export_iocs_pdf(
    limit: int = Query(500, le=2000),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Build IOC list from recent incidents' indicators field."""
    from app.models.threat_intel import ThreatIncident  # adjust if model path differs
    incs = (
        db.query(ThreatIncident)
        .order_by(ThreatIncident.published_date.desc())
        .limit(limit)
        .all()
    )
    iocs = []
    seen = set()
    for inc in incs:
        inds = inc.indicators or []
        if not isinstance(inds, list):
            continue
        for raw in inds:
            s = str(raw)
            if s in seen:
                continue
            seen.add(s)
            typ = "Other"
            low = s.lower()
            if low.startswith("cve-"):
                typ = "CVE"
            elif "url:" in low or low.startswith("http"):
                typ = "URL"
            elif any(c in s for c in ".:") and not low.startswith("cve"):
                if s.replace(".", "").replace(":", "").isdigit() or s.count(".") == 3:
                    typ = "IP"
                else:
                    typ = "Domain"
            iocs.append({
                "indicator": s,
                "type": typ,
                "source": getattr(inc, "source", None) or "—",
                "risk": "—",
            })
    pdf = ioc_list_report(iocs, {"filter": f"from last {limit} incidents"})
    return _pdf(pdf, "ioc_report.pdf")


@router.get("/cves")
def export_cves_pdf(
    limit: int = Query(500, le=2000),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    from app.models.threat_intel import ThreatIncident
    incs = (
        db.query(ThreatIncident)
        .order_by(ThreatIncident.published_date.desc())
        .limit(limit)
        .all()
    )
    items = []
    for inc in incs:
        title = (inc.title or "")
        inds = inc.indicators or []
        cves = [str(x) for x in inds if str(x).upper().startswith("CVE-")]
        if "CVE-" in title.upper() or cves:
            items.append({
                "cve_id": cves[0] if cves else title[:40],
                "severity": getattr(inc, "severity", None) or "—",
                "source": getattr(inc, "source", None) or "—",
                "title": title,
            })
    pdf = cve_list_report(items)
    return _pdf(pdf, "cve_report.pdf")
