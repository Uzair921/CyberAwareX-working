from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, and_, desc, asc
from datetime import datetime, timedelta
from typing import Optional, List
import re

from app.database.database import get_db
from app.utils.security import get_current_active_user
from app.models.threat_intel import ThreatIncident, ThreatFeed
from app.services.threat_intel_service import ThreatIntelService
from app.services.feed_analyzer import FeedAnalyzer
from app.services.report_generator import ReportGenerator
from fastapi.responses import Response

router = APIRouter(prefix="/api/v1/threat-intel", tags=["Threat Intelligence"])

# ============================================
# FETCH - NO AUTH REQUIRED
# ============================================
@router.post("/fetch")
@router.post("/fetch/")
async def fetch_threat_data(
    db: Session = Depends(get_db)
):
    """Fetch threat data from all 30+ sources - NO AUTH"""
    try:
        results = await ThreatIntelService.fetch_all_threat_data(db)
        try:
            s = _ti_settings(db)
            from datetime import datetime, timezone
            s.last_fetch_at = datetime.now(timezone.utc)
            s.last_fetch_status = "success"
            s.last_fetch_message = str(results)[:500]
            db.commit()
        except Exception:
            pass
        return {
            "success": True,
            **results,
            "message": f"Fetched from {len(results.get('sources_used', []))} sources",
            "elapsed_seconds": results.get("elapsed_seconds", 0)
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

# ============================================
# INCIDENTS - NO AUTH
# ============================================
@router.get("/incidents")
@router.get("/incidents/")
def get_incidents(
    severity: Optional[str] = None,
    source: Optional[str] = None,
    search: Optional[str] = None,
    darkweb_only: bool = False,
    ransomware_only: bool = False,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    sort_by: str = Query("published_date", pattern="^(published_date|severity|source|title)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    limit: int = Query(100, le=2000),
    offset: int = 0,
    db: Session = Depends(get_db)
):
    query = db.query(ThreatIncident)

    if severity:
        query = query.filter(ThreatIncident.severity == severity)
    if source:
        query = query.filter(ThreatIncident.source == source)
    if search:
        query = query.filter(
            or_(
                ThreatIncident.title.ilike(f"%{search}%"),
                ThreatIncident.description.ilike(f"%{search}%"),
            )
        )
    if darkweb_only:
        query = query.filter(
            or_(
                ThreatIncident.source.ilike("%dark%"),
                ThreatIncident.source.ilike("%ransom%"),
                ThreatIncident.title.ilike("%ransom%"),
                ThreatIncident.source.ilike("%Feodo%"),
            )
        )
    if ransomware_only:
        query = query.filter(
            or_(
                ThreatIncident.source.ilike("%ransom%"),
                ThreatIncident.title.ilike("%ransomware%"),
                ThreatIncident.title.ilike("%leak%"),
            )
        )
    if date_from:
        try:
            query = query.filter(ThreatIncident.published_date >= datetime.fromisoformat(date_from))
        except:
            pass
    if date_to:
        try:
            query = query.filter(ThreatIncident.published_date <= datetime.fromisoformat(date_to))
        except:
            pass

    total = query.count()
    sort_col = getattr(ThreatIncident, sort_by, ThreatIncident.published_date)
    query = query.order_by(desc(sort_col) if sort_order == "desc" else asc(sort_col))
    incidents = query.offset(offset).limit(limit).all()

    return {
        "incidents": [
            {
                "id": i.id,
                "title": i.title,
                "description": i.description,
                "severity": i.severity,
                "source": i.source,
                "source_url": i.source_url,
                "indicators": i.indicators or [],
                "mitigation": i.mitigation,
                "status": i.status,
                "published_date": i.published_date.isoformat() if i.published_date else None,
                "is_darkweb": any(kw in (i.source or "").lower() for kw in ["dark", "ransom", "feodo", "bazaar"]),
            } for i in incidents
        ],
        "total": total,
        "limit": limit,
        "offset": offset
    }

# ============================================
# FEEDS - NO AUTH
# ============================================
@router.get("/feeds")
@router.get("/feeds/")
def get_feeds(
    category: Optional[str] = None,
    source: Optional[str] = None,
    search: Optional[str] = None,
    unread_only: bool = False,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    limit: int = Query(100, le=2000),
    offset: int = 0,
    db: Session = Depends(get_db)
):
    query = db.query(ThreatFeed)

    if category:
        query = query.filter(ThreatFeed.category == category)
    if source:
        query = query.filter(ThreatFeed.source == source)
    if search:
        query = query.filter(
            or_(
                ThreatFeed.title.ilike(f"%{search}%"),
                ThreatFeed.summary.ilike(f"%{search}%"),
            )
        )
    if unread_only:
        query = query.filter(ThreatFeed.is_read == False)
    if date_from:
        try:
            query = query.filter(ThreatFeed.published_date >= datetime.fromisoformat(date_from))
        except:
            pass
    if date_to:
        try:
            query = query.filter(ThreatFeed.published_date <= datetime.fromisoformat(date_to))
        except:
            pass

    total = query.count()
    feeds = query.order_by(ThreatFeed.published_date.desc()).offset(offset).limit(limit).all()

    return {
        "feeds": [
            {
                "id": f.id,
                "title": f.title,
                "summary": f.summary,
                "link": f.link,
                "source": f.source,
                "category": f.category,
                "published_date": f.published_date.isoformat() if f.published_date else None,
                "is_read": f.is_read,
            } for f in feeds
        ],
        "total": total,
        "limit": limit,
        "offset": offset
    }

# ============================================
# STATS - NO AUTH
# ============================================
@router.get("/stats")
@router.get("/stats/")
def get_stats(
    db: Session = Depends(get_db)
):
    total_incidents = db.query(ThreatIncident).count()
    critical = db.query(ThreatIncident).filter(ThreatIncident.severity == "critical").count()
    high = db.query(ThreatIncident).filter(ThreatIncident.severity == "high").count()
    medium = db.query(ThreatIncident).filter(ThreatIncident.severity == "medium").count()
    low = db.query(ThreatIncident).filter(ThreatIncident.severity == "low").count()
    total_feeds = db.query(ThreatFeed).count()
    unread = db.query(ThreatFeed).filter(ThreatFeed.is_read == False).count()

    darkweb_count = db.query(ThreatIncident).filter(
        or_(
            ThreatIncident.source.ilike("%dark%"),
            ThreatIncident.source.ilike("%ransom%"),
            ThreatIncident.source.ilike("%Feodo%"),
            ThreatIncident.source.ilike("%Bazaar%"),
        )
    ).count()

    ransomware_count = db.query(ThreatIncident).filter(
        or_(
            ThreatIncident.source.ilike("%ransom%"),
            ThreatIncident.title.ilike("%ransomware%"),
        )
    ).count()

    source_stats = {}
    for s, c in db.query(ThreatIncident.source, func.count(ThreatIncident.id)).group_by(ThreatIncident.source).all():
        source_stats[s] = c

    now = datetime.now()
    week_ago = now - timedelta(days=7)
    two_weeks_ago = now - timedelta(days=14)
    recent_7 = db.query(ThreatIncident).filter(ThreatIncident.published_date >= week_ago).count()
    prior_7 = db.query(ThreatIncident).filter(
        and_(ThreatIncident.published_date >= two_weeks_ago, ThreatIncident.published_date < week_ago)
    ).count()
    trend_pct = round(((recent_7 - prior_7) / max(prior_7, 1)) * 100, 1)

    recent_incidents = db.query(ThreatIncident).order_by(ThreatIncident.published_date.desc()).limit(5).all()
    recent_feeds = db.query(ThreatFeed).order_by(ThreatFeed.published_date.desc()).limit(5).all()

    return {
        "stats": {
            "total_incidents": total_incidents,
            "critical": critical,
            "high": high,
            "medium": medium,
            "low": low,
            "total_feeds": total_feeds,
            "unread_feeds": unread,
            "darkweb_incidents": darkweb_count,
            "ransomware_incidents": ransomware_count,
            "recent_7_days": recent_7,
            "trend_pct": trend_pct,
        },
        "source_stats": source_stats,
        "recent_incidents": [
            {
                "id": i.id,
                "title": i.title,
                "severity": i.severity,
                "source": i.source,
                "published_date": i.published_date.isoformat() if i.published_date else None,
            } for i in recent_incidents
        ],
        "recent_feeds": [
            {
                "id": f.id,
                "title": f.title,
                "source": f.source,
                "published_date": f.published_date.isoformat() if f.published_date else None,
            } for f in recent_feeds
        ]
    }

# ============================================
# OSINT - IP Lookup - NO AUTH
# ============================================
@router.get("/osint/cve/{cve_id}")
async def lookup_cve(cve_id: str):
    return await ThreatIntelService.lookup_cve(cve_id)

@router.get("/osint/ip/{ip_address}")
async def lookup_ip(
    ip_address: str
):
    if not re.match(r'^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$', ip_address):
        raise HTTPException(status_code=400, detail="Invalid IP address")
    return await ThreatIntelService.lookup_ip(ip_address)

# ============================================
# OSINT - Domain Lookup - NO AUTH
# ============================================
@router.get("/osint/domain/{domain}")
async def lookup_domain(
    domain: str
):
    return await ThreatIntelService.lookup_domain(domain)

# ============================================
# OSINT - Bulk IOC Lookup - NO AUTH
# ============================================
@router.post("/osint/bulk-ioc")
@router.post("/osint/bulk-ioc/")
async def bulk_ioc_lookup(
    iocs: List[str] = Body(..., embed=True)
):
    if len(iocs) > 10:
        raise HTTPException(status_code=400, detail="Maximum 10 IOCs per request")
    return await ThreatIntelService.bulk_ioc_lookup(iocs)

# ============================================
# DARK WEB - NO AUTH
# ============================================
@router.get("/darkweb")
@router.get("/darkweb/")
def get_darkweb_incidents(
    limit: int = 50,
    db: Session = Depends(get_db)
):
    incidents = db.query(ThreatIncident).filter(
        or_(
            ThreatIncident.source.ilike("%dark%"),
            ThreatIncident.source.ilike("%Ransom%"),
            ThreatIncident.source.ilike("%Feodo%"),
            ThreatIncident.source.ilike("%Bazaar%"),
            ThreatIncident.title.ilike("%ransomware%"),
            ThreatIncident.title.ilike("%Leak%"),
            ThreatIncident.title.ilike("%dark web%"),
        )
    ).order_by(ThreatIncident.published_date.desc()).limit(limit).all()

    return {
        "incidents": [
            {
                "id": i.id,
                "title": i.title,
                "description": i.description,
                "severity": i.severity,
                "source": i.source,
                "indicators": i.indicators or [],
                "published_date": i.published_date.isoformat() if i.published_date else None,
            } for i in incidents
        ],
        "total": len(incidents)
    }

# ============================================
# REPORTS - NO AUTH
# ============================================
@router.get("/incident/{incident_id}/report")
def generate_report_default(
    incident_id: str,
    db: Session = Depends(get_db)
):
    incident = db.query(ThreatIncident).filter(ThreatIncident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    return ReportGenerator.generate_incident_report(incident)

@router.get("/incident/{incident_id}/report/{format_type}")
def generate_report_by_format(
    incident_id: str,
    format_type: str,
    db: Session = Depends(get_db)
):
    incident = db.query(ThreatIncident).filter(ThreatIncident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    content, mime_type, extension = ReportGenerator.generate_report(incident, format_type)
    if not content:
        raise HTTPException(status_code=503, detail=f"Format '{format_type}' not available")
    return Response(
        content=content, media_type=mime_type,
        headers={"Content-Disposition": f"attachment; filename=incident_report_{incident_id[:8]}{extension}"}
    )

# ============================================
# MARK FEED READ - NO AUTH
# ============================================
@router.post("/feeds/{feed_id}/read")
def mark_feed_read(
    feed_id: str,
    db: Session = Depends(get_db)
):
    feed = db.query(ThreatFeed).filter(ThreatFeed.id == feed_id).first()
    if not feed:
        raise HTTPException(status_code=404, detail="Feed not found")
    feed.is_read = True
    db.commit()
    return {"success": True}


# ---- TI scheduler settings (GUI controllable) ----
from pydantic import BaseModel, Field
from typing import Optional
from app.models.threat_intel_settings import ThreatIntelSettings
from app.services.ti_scheduler import run_fetch_once
import uuid
from datetime import datetime, timezone

class TISettingsUpdate(BaseModel):
    auto_fetch_enabled: Optional[bool] = None
    interval_minutes: Optional[int] = Field(None, ge=5, le=1440)

def _ti_settings(db: Session) -> ThreatIntelSettings:
    row = db.query(ThreatIntelSettings).first()
    if not row:
        row = ThreatIntelSettings(id=str(uuid.uuid4()), auto_fetch_enabled=True, interval_minutes=60)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row

def _ti_settings_out(s: ThreatIntelSettings):
    return {
        "auto_fetch_enabled": s.auto_fetch_enabled,
        "interval_minutes": s.interval_minutes,
        "last_fetch_at": s.last_fetch_at.isoformat() if s.last_fetch_at else None,
        "last_fetch_status": s.last_fetch_status,
        "last_fetch_message": s.last_fetch_message,
    }

@router.get("/settings")
@router.get("/settings/")
def get_ti_settings(db: Session = Depends(get_db), current_user=Depends(get_current_active_user)):
    return _ti_settings_out(_ti_settings(db))

@router.put("/settings")
@router.put("/settings/")
def update_ti_settings(body: TISettingsUpdate, db: Session = Depends(get_db), current_user=Depends(get_current_active_user)):
    s = _ti_settings(db)
    if body.auto_fetch_enabled is not None:
        s.auto_fetch_enabled = body.auto_fetch_enabled
    if body.interval_minutes is not None:
        s.interval_minutes = max(5, min(1440, body.interval_minutes))
    s.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(s)
    return _ti_settings_out(s)



