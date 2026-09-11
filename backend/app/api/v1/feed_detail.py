
import re
import html as _html

def _strip_html(s: str) -> str:
    if not s:
        return ""
    s = re.sub(r"<script[\s\S]*?</script>", "", s, flags=re.I)
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"</p>", "\n\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    s = _html.unescape(s)
    return re.sub(r"\n{3,}", "\n\n", s).strip()

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.database.database import get_db
from app.models.threat_intel import ThreatFeed, ThreatIncident
from app.services.feed_analyzer import FeedAnalyzer

router = APIRouter(prefix="/api/v1/feed-detail", tags=["Feed Detail"])

def _feed_to_dict(f: ThreatFeed) -> dict:
    return {
        "id": f.id,
        "title": f.title,
        "summary": _strip_html(f.summary or ""),
        "link": f.link,
        "link": f.link,
        "source": f.source,
        "category": f.category,
        "published_date": f.published_date.isoformat() if f.published_date else None,
        "is_read": f.is_read,
    }

def _get_feed_or_404(feed_id: str, db: Session) -> ThreatFeed:
    feed = db.query(ThreatFeed).filter(ThreatFeed.id == feed_id).first()
    if not feed:
        raise HTTPException(status_code=404, detail="Feed not found")
    return feed

def _analyze(feed: ThreatFeed) -> dict:
    if feed.link:
        return FeedAnalyzer.analyze_feed_content(feed.link)
    return {"success": False, "error": "No URL", "analysis": {}}

# ============================================
# MAIN DETAIL
# ============================================
@router.get("/{feed_id}")
def get_feed_detail(feed_id: str, db: Session = Depends(get_db)):
    feed = _get_feed_or_404(feed_id, db)
    if not feed.is_read:
        feed.is_read = True
        db.commit()
    result = _analyze(feed)
    return {
        "feed": _feed_to_dict(feed),
        "analysis": result.get("analysis", {}),
        "scraped_success": result.get("success", False),
        "error": result.get("error"),
    }

# ============================================
# SUMMARY
# ============================================
@router.get("/{feed_id}/summary")
def get_feed_summary(feed_id: str, db: Session = Depends(get_db)):
    feed = _get_feed_or_404(feed_id, db)
    result = _analyze(feed)
    analysis = result.get("analysis", {})
    return {
        "title": feed.title,
        "what_happened": analysis.get("summary", feed.summary or "No summary available"),
        "when": analysis.get("date", feed.published_date.strftime("%Y-%m-%d") if feed.published_date else "Unknown"),
        "who_is_affected": ", ".join(analysis.get("affected_entities") or analysis.get("target_industry") or ["Unknown"])[:200],
        "attack_type": (analysis.get("attack_type") or {}).get("primary", "Unknown"),
        "severity": analysis.get("severity", "Unknown"),
        "confidence": analysis.get("confidence", "low"),
        "threat_score": analysis.get("threat_score", 0),
        "root_cause": analysis.get("root_cause", "Not identified"),
        "key_points": analysis.get("key_points", []),
        "read_time_minutes": analysis.get("read_time_minutes", 1),
        "in_simple_words": (
            f"This is a {analysis.get('severity', 'medium')}-severity {(analysis.get('attack_type') or {}).get('primary', 'security')} "
            f"threat targeting {', '.join((analysis.get('target_industry') or ['various'])[:2])} sectors. "
            f"{analysis.get('root_cause', 'The root cause is being investigated.')}"
        ),
    }

# ============================================
# TECHNICAL
# ============================================
@router.get("/{feed_id}/technical")
def get_feed_technical(feed_id: str, db: Session = Depends(get_db)):
    feed = _get_feed_or_404(feed_id, db)
    result = _analyze(feed)
    analysis = result.get("analysis", {})
    return {
        "title": feed.title,
        "attack_patterns": analysis.get("attack_patterns", []),
        "iocs": analysis.get("iocs", {"ips": [], "domains": [], "urls": [], "hashes": [], "cves": [], "emails": []}),
        "mitre_techniques": analysis.get("mitre_techniques", []),
        "mitigation": analysis.get("mitigation", []),
        "key_points": analysis.get("key_points", []),
        "related_links": analysis.get("related_links", []),
        "ioc_count": analysis.get("ioc_count", 0),
        "full_text_preview": analysis.get("full_text_preview", ""),
        "word_count": analysis.get("word_count", 0),
    }

# ============================================
# CORRELATIONS
# ============================================
@router.get("/{feed_id}/correlate")
def get_feed_correlations(feed_id: str, db: Session = Depends(get_db)):
    feed = _get_feed_or_404(feed_id, db)
    result = _analyze(feed)
    analysis = result.get("analysis", {})
    iocs = analysis.get("iocs", {})

    # Related feeds
    related_feeds = []
    same_src = db.query(ThreatFeed).filter(
        ThreatFeed.source == feed.source, 
        ThreatFeed.id != feed.id
    ).order_by(ThreatFeed.published_date.desc()).limit(6).all()
    for f in same_src:
        related_feeds.append({
            "id": f.id,
            "title": f.title,
            "published_date": f.published_date.isoformat() if f.published_date else None,
            "link": f.link,
            "source": f.source,
        })

    # Related incidents
    related_incidents = []
    primary_type = (analysis.get("attack_type") or {}).get("primary", "")
    cves = iocs.get("cves", [])
    if primary_type or cves:
        q = db.query(ThreatIncident)
        if cves:
            q = q.filter(or_(*[ThreatIncident.title.ilike(f"%{cve}%") for cve in cves[:3]]))
        elif primary_type:
            q = q.filter(ThreatIncident.title.ilike(f"%{primary_type.lower()}%"))
        for inc in q.limit(5).all():
            related_incidents.append({
                "id": inc.id,
                "title": inc.title,
                "severity": inc.severity,
                "source": inc.source,
                "published_date": inc.published_date.isoformat() if inc.published_date else None,
            })

    return {
        "feed": {"id": feed.id, "title": feed.title},
        "related_feeds": related_feeds,
        "related_incidents": related_incidents,
        "iocs": iocs,
        "attack_patterns": analysis.get("attack_patterns", []),
        "affected_entities": analysis.get("affected_entities", []),
        "mitre_techniques": analysis.get("mitre_techniques", []),
    }
