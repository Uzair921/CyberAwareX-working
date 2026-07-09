from fastapi import APIRouter, Depends, HTTPException, Query, Path, Body
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, and_, desc, asc
from datetime import datetime, timedelta
from typing import Optional, List
import asyncio
import aiohttp
import re

from app.database.database import get_db
from app.models.threat_intel import ThreatIncident, ThreatFeed
from app.services.threat_intel_service import ThreatIntelService
from app.services.advanced_threat_intel import AdvancedThreatIntel
from app.services.report_generator import ReportGenerator
from app.utils.security import get_current_active_user
from fastapi.responses import Response

router = APIRouter(prefix="/api/v1/threat-intel", tags=["Threat Intelligence"])

# ──────────────────────────────────────────────────────────
# FETCH
# ──────────────────────────────────────────────────────────

@router.post("/fetch")
async def fetch_threat_data(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    if current_user.role != 'super_admin':
        raise HTTPException(status_code=403, detail="Super admin access required")
    try:
        results = await ThreatIntelService.fetch_all_threat_data(db)
        return {
            "success": True,
            **results,
            "message": f"Fetched from {len(results.get('sources_used', []))} sources"
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

# ──────────────────────────────────────────────────────────
# INCIDENTS — ADVANCED SEARCH
# ──────────────────────────────────────────────────────────

@router.get("/incidents")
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
    limit: int = Query(100, le=500),
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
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
        except Exception:
            pass
    if date_to:
        try:
            query = query.filter(ThreatIncident.published_date <= datetime.fromisoformat(date_to))
        except Exception:
            pass

    total = query.count()

    sort_col = getattr(ThreatIncident, sort_by, ThreatIncident.published_date)
    if sort_order == "desc":
        query = query.order_by(desc(sort_col))
    else:
        query = query.order_by(asc(sort_col))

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

# ──────────────────────────────────────────────────────────
# FEEDS — ADVANCED SEARCH
# ──────────────────────────────────────────────────────────

@router.get("/feeds")
def get_feeds(
    category: Optional[str] = None,
    source: Optional[str] = None,
    search: Optional[str] = None,
    unread_only: bool = False,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    limit: int = Query(100, le=500),
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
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
        except Exception:
            pass
    if date_to:
        try:
            query = query.filter(ThreatFeed.published_date <= datetime.fromisoformat(date_to))
        except Exception:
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

# ──────────────────────────────────────────────────────────
# STATS
# ──────────────────────────────────────────────────────────

@router.get("/stats")
def get_stats(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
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
            ThreatIncident.title.ilike("%Ransomware%"),
        )
    ).count()

    source_stats = {}
    for s, c in db.query(ThreatIncident.source, func.count(ThreatIncident.id)).group_by(ThreatIncident.source).all():
        source_stats[s] = c

    # Trend: incidents last 7 days vs prior 7 days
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

# ──────────────────────────────────────────────────────────
# SOURCES
# ──────────────────────────────────────────────────────────

@router.get("/sources")
def get_sources(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    return {
        "apis": [
            "NVD", "AlienVault OTX", "AbuseIPDB", "VirusTotal",
            "Shodan", "URLScan", "GreyNoise", "MalwareBazaar",
            "ThreatFox", "URLhaus", "OpenPhish", "Feodo Tracker",
            "SSL Blacklist", "CriminalIP",
        ],
        "darkweb": ["RansomWatch", "RansomLook"],
        "rss_feeds": list(ThreatIntelService.RSS_FEEDS.keys()),
        "total_sources": 14 + 2 + len(ThreatIntelService.RSS_FEEDS),
        "active_sources": list(set(
            [f.source for f in db.query(ThreatFeed).all()] +
            [i.source for i in db.query(ThreatIncident).all()]
        ))
    }

# ──────────────────────────────────────────────────────────
# DARK WEB ENDPOINT
# ──────────────────────────────────────────────────────────

@router.get("/darkweb")
def get_darkweb_incidents(
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Get all dark web / ransomware leak incidents"""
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

# ──────────────────────────────────────────────────────────
# OSINT / IP LOOKUP
# ──────────────────────────────────────────────────────────

@router.get("/osint/ip/{ip_address}")
async def lookup_ip(
    ip_address: str,
    current_user=Depends(get_current_active_user)
):
    """OSINT enrichment for an IP address — AbuseIPDB + IPInfo + GreyNoise"""
    # Validate IP
    if not re.match(r'^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$', ip_address):
        raise HTTPException(status_code=400, detail="Invalid IP address")

    results = {}

    async with aiohttp.ClientSession() as session:
        # AbuseIPDB
        try:
            headers = {"Key": ThreatIntelService.API_KEYS["abuseipdb"], "Accept": "application/json"}
            async with session.get(
                f"https://api.abuseipdb.com/api/v2/check?ipAddress={ip_address}&maxAgeInDays=90&verbose",
                headers=headers, timeout=15
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    d = data.get("data", {})
                    results["abuseipdb"] = {
                        "abuse_score": d.get("abuseConfidenceScore"),
                        "country": d.get("countryCode"),
                        "isp": d.get("isp"),
                        "domain": d.get("domain"),
                        "total_reports": d.get("totalReports"),
                        "last_reported": d.get("lastReportedAt"),
                        "is_whitelisted": d.get("isWhitelisted"),
                        "usage_type": d.get("usageType"),
                    }
        except Exception as e:
            results["abuseipdb"] = {"error": str(e)}

        # IPInfo
        try:
            async with session.get(
                f"https://ipinfo.io/{ip_address}/json?token={ThreatIntelService.API_KEYS['ipinfo']}",
                timeout=15
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    results["ipinfo"] = {
                        "country": data.get("country"),
                        "region": data.get("region"),
                        "city": data.get("city"),
                        "org": data.get("org"),
                        "timezone": data.get("timezone"),
                        "loc": data.get("loc"),
                        "hostname": data.get("hostname"),
                    }
        except Exception as e:
            results["ipinfo"] = {"error": str(e)}

        # GreyNoise community
        try:
            headers = {"key": ThreatIntelService.API_KEYS["greynoise"]}
            async with session.get(
                f"{ThreatIntelService.GREYNOISE_API}{ip_address}",
                headers=headers, timeout=15
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    results["greynoise"] = {
                        "noise": data.get("noise"),
                        "riot": data.get("riot"),
                        "classification": data.get("classification"),
                        "name": data.get("name"),
                        "link": data.get("link"),
                        "last_seen": data.get("last_seen"),
                    }
        except Exception as e:
            results["greynoise"] = {"error": str(e)}

    # Threat score
    abuse_score = results.get("abuseipdb", {}).get("abuse_score", 0) or 0
    is_noise = results.get("greynoise", {}).get("noise", False)
    classification = results.get("greynoise", {}).get("classification", "")
    threat_score = abuse_score
    if is_noise:
        threat_score += 20
    if classification == "malicious":
        threat_score += 30
    threat_score = min(threat_score, 100)

    verdict = "clean"
    if threat_score >= 70:
        verdict = "malicious"
    elif threat_score >= 30:
        verdict = "suspicious"

    return {
        "ip": ip_address,
        "threat_score": threat_score,
        "verdict": verdict,
        "sources": results
    }

# ──────────────────────────────────────────────────────────
# OSINT / DOMAIN LOOKUP
# ──────────────────────────────────────────────────────────

@router.get("/osint/domain/{domain}")
async def lookup_domain(
    domain: str,
    current_user=Depends(get_current_active_user)
):
    """OSINT enrichment for a domain — URLScan + VirusTotal"""
    results = {}

    async with aiohttp.ClientSession() as session:
        # VirusTotal domain report
        try:
            headers = {"x-apikey": ThreatIntelService.API_KEYS["virustotal"]}
            async with session.get(
                f"https://www.virustotal.com/api/v3/domains/{domain}",
                headers=headers, timeout=15
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    attrs = data.get("data", {}).get("attributes", {})
                    last_stats = attrs.get("last_analysis_stats", {})
                    results["virustotal"] = {
                        "malicious": last_stats.get("malicious", 0),
                        "suspicious": last_stats.get("suspicious", 0),
                        "harmless": last_stats.get("harmless", 0),
                        "reputation": attrs.get("reputation", 0),
                        "categories": attrs.get("categories", {}),
                        "registrar": attrs.get("registrar"),
                        "creation_date": attrs.get("creation_date"),
                        "whois": (attrs.get("whois", "") or "")[:500],
                    }
        except Exception as e:
            results["virustotal"] = {"error": str(e)}

        # URLScan search
        try:
            headers = {"API-Key": ThreatIntelService.API_KEYS["urlscan"]}
            async with session.get(
                f"https://urlscan.io/api/v1/search/?q=domain:{domain}&size=5",
                headers=headers, timeout=15
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    results["urlscan"] = {
                        "total_scans": data.get("total", 0),
                        "recent_scans": [
                            {
                                "url": r.get("page", {}).get("url"),
                                "malicious": r.get("verdicts", {}).get("overall", {}).get("malicious", False),
                                "score": r.get("verdicts", {}).get("overall", {}).get("score", 0),
                                "date": r.get("task", {}).get("time"),
                            } for r in data.get("results", [])[:3]
                        ]
                    }
        except Exception as e:
            results["urlscan"] = {"error": str(e)}

    vt = results.get("virustotal", {})
    malicious = vt.get("malicious", 0) or 0
    suspicious = vt.get("suspicious", 0) or 0
    verdict = "clean"
    if malicious >= 3:
        verdict = "malicious"
    elif malicious >= 1 or suspicious >= 3:
        verdict = "suspicious"

    return {
        "domain": domain,
        "verdict": verdict,
        "sources": results
    }

# ──────────────────────────────────────────────────────────
# BULK IOC LOOKUP
# ──────────────────────────────────────────────────────────

@router.post("/osint/bulk-ioc")
async def bulk_ioc_lookup(
    iocs: List[str] = Body(..., embed=True),
    current_user=Depends(get_current_active_user)
):
    """Bulk lookup up to 10 IOCs against ThreatFox"""
    if len(iocs) > 10:
        raise HTTPException(status_code=400, detail="Maximum 10 IOCs per request")

    results = []
    async with aiohttp.ClientSession() as session:
        for ioc in iocs:
            try:
                payload = {"query": "search_ioc", "search_term": ioc}
                headers = {"API-KEY": ThreatIntelService.API_KEYS["abuse_ch"]}
                async with session.post(
                    ThreatIntelService.THREATFOX_API,
                    json=payload,
                    headers=headers,
                    timeout=15
                ) as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        if data.get("query_status") == "ok":
                            matches = data.get("data", [])
                            results.append({
                                "ioc": ioc,
                                "found": True,
                                "matches": len(matches),
                                "malware_families": list(set(m.get("malware") for m in matches)),
                                "threat_types": list(set(m.get("threat_type") for m in matches)),
                                "first_seen": matches[0].get("first_seen") if matches else None,
                                "confidence": max((m.get("confidence_level", 0) for m in matches), default=0),
                            })
                        else:
                            results.append({"ioc": ioc, "found": False})
            except Exception as e:
                results.append({"ioc": ioc, "error": str(e)})

    return {"results": results, "total": len(results)}

# ──────────────────────────────────────────────────────────
# ADVANCED ANALYTICS
# ──────────────────────────────────────────────────────────

@router.get("/advanced/timeline")
def get_timeline_data(
    period: str = Query("week", pattern="^(day|week|month)$"),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    incidents = db.query(ThreatIncident).all()
    incident_data = [{"id": i.id, "title": i.title, "severity": i.severity, "published_date": i.published_date.isoformat() if i.published_date else None} for i in incidents]
    return AdvancedThreatIntel.get_threat_timeline_data(incident_data, period)

@router.get("/advanced/severity-gauge")
def get_severity_gauge(db: Session = Depends(get_db), current_user=Depends(get_current_active_user)):
    incidents = db.query(ThreatIncident).all()
    return AdvancedThreatIntel.get_severity_gauge_data([{"severity": i.severity} for i in incidents])

@router.get("/advanced/wordcloud")
def get_wordcloud_data(db: Session = Depends(get_db), current_user=Depends(get_current_active_user)):
    incidents = db.query(ThreatIncident).all()
    return AdvancedThreatIntel.get_word_cloud_data([{"title": i.title, "description": i.description, "severity": i.severity} for i in incidents])

@router.get("/advanced/ai-summary")
def get_ai_summary(db: Session = Depends(get_db), current_user=Depends(get_current_active_user)):
    incidents = db.query(ThreatIncident).all()
    feeds = db.query(ThreatFeed).all()
    incident_data = [{"id": i.id, "title": i.title, "description": i.description, "severity": i.severity, "source": i.source, "published_date": i.published_date.isoformat() if i.published_date else None, "indicators": i.indicators or []} for i in incidents]
    feed_data = [{"title": f.title, "summary": f.summary, "source": f.source, "published_date": f.published_date.isoformat() if f.published_date else None} for f in feeds]
    return {"summary": AdvancedThreatIntel.generate_ai_summary(incident_data, feed_data)}

@router.get("/advanced/mitre-attack")
def get_mitre_attack_data(current_user=Depends(get_current_active_user)):
    return AdvancedThreatIntel.get_attack_tactics_distribution()

@router.get("/advanced/cvss-distribution")
def get_cvss_distribution(db: Session = Depends(get_db), current_user=Depends(get_current_active_user)):
    incidents = db.query(ThreatIncident).all()
    return AdvancedThreatIntel.get_cvss_distribution([{"indicators": i.indicators or []} for i in incidents])

@router.get("/advanced/source-breakdown")
def get_source_breakdown(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Detailed per-source breakdown with severity distribution"""
    rows = (
        db.query(ThreatIncident.source, ThreatIncident.severity, func.count(ThreatIncident.id))
        .group_by(ThreatIncident.source, ThreatIncident.severity)
        .all()
    )
    breakdown = {}
    for source, severity, count in rows:
        if source not in breakdown:
            breakdown[source] = {"critical": 0, "high": 0, "medium": 0, "low": 0, "total": 0}
        breakdown[source][severity or "low"] = count
        breakdown[source]["total"] += count

    return {"breakdown": breakdown}

@router.get("/advanced/geo-distribution")
def get_geo_distribution(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Extract country mentions from indicators for geo heatmap"""
    incidents = db.query(ThreatIncident).all()
    country_counts = {}
    import re as _re
    country_pattern = _re.compile(r'Country:\s*([A-Z]{2,3}|[A-Za-z ]+)', _re.IGNORECASE)
    for i in incidents:
        for indicator in (i.indicators or []):
            m = country_pattern.search(indicator)
            if m:
                c = m.group(1).strip()
                country_counts[c] = country_counts.get(c, 0) + 1

    return {
        "countries": [{"country": k, "count": v} for k, v in sorted(country_counts.items(), key=lambda x: -x[1])],
        "total": sum(country_counts.values())
    }

@router.get("/advanced/ransomware-groups")
def get_ransomware_groups(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Ransomware group activity summary"""
    incidents = db.query(ThreatIncident).filter(
        or_(
            ThreatIncident.source.ilike("%ransom%"),
            ThreatIncident.title.ilike("%ransomware%"),
        )
    ).all()

    import re as _re
    groups = {}
    group_pattern = _re.compile(r'\[([^\]]+)\]')
    for i in incidents:
        m = group_pattern.search(i.title or "")
        if m:
            g = m.group(1)
            if g not in groups:
                groups[g] = {"name": g, "count": 0, "victims": [], "latest": None}
            groups[g]["count"] += 1
            # Extract victim
            victim_match = _re.match(r'(?:🔴 )?Ransomware(?:\s+Leak)?:\s*(.+?)\s*\[', i.title or "")
            if victim_match:
                groups[g]["victims"].append(victim_match.group(1).strip())
            if i.published_date:
                if not groups[g]["latest"] or i.published_date > groups[g]["latest"]:
                    groups[g]["latest"] = i.published_date

    result = sorted(groups.values(), key=lambda x: -x["count"])
    for r in result:
        r["victims"] = r["victims"][:5]
        if r["latest"]:
            r["latest"] = r["latest"].isoformat()

    return {"groups": result, "total_groups": len(result)}

# ──────────────────────────────────────────────────────────
# REPORT GENERATION
# ──────────────────────────────────────────────────────────

@router.get("/incident/{incident_id}/report")
def generate_report_default(
    incident_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    incident = db.query(ThreatIncident).filter(ThreatIncident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    incident_data = {
        "id": incident.id, "title": incident.title, "description": incident.description,
        "severity": incident.severity, "source": incident.source, "source_url": incident.source_url,
        "status": incident.status, "published_date": incident.published_date.isoformat() if incident.published_date else None,
        "mitigation": incident.mitigation, "indicators": incident.indicators or []
    }
    text = (incident.description or "") + " " + (" ".join(incident.indicators) if incident.indicators else "")
    iocs = AdvancedThreatIntel.extract_iocs(text)
    report = ReportGenerator.generate_markdown_report(incident_data, iocs)

    return {
        "incident": incident_data, "iocs": iocs, "report": report,
        "report_format": "markdown", "available_formats": ["md", "pdf", "docx"],
        "format_status": {"md": True, "pdf": ReportGenerator.PDF_AVAILABLE, "docx": ReportGenerator.DOCX_AVAILABLE}
    }

@router.get("/incident/{incident_id}/report/{format_type}")
def generate_report_by_format(
    incident_id: str,
    format_type: str = Path(..., pattern="^(md|pdf|docx)$"),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    incident = db.query(ThreatIncident).filter(ThreatIncident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    incident_data = {
        "id": incident.id, "title": incident.title, "description": incident.description,
        "severity": incident.severity, "source": incident.source, "source_url": incident.source_url,
        "status": incident.status, "published_date": incident.published_date.isoformat() if incident.published_date else None,
        "mitigation": incident.mitigation, "indicators": incident.indicators or []
    }
    content, mime_type, extension = ReportGenerator.generate_report(incident_data, format_type)
    if not content:
        raise HTTPException(status_code=503, detail=f"Format '{format_type}' not available")

    return Response(
        content=content, media_type=mime_type,
        headers={"Content-Disposition": f"attachment; filename=incident_report_{incident_id[:8]}{extension}", "Access-Control-Expose-Headers": "Content-Disposition"}
    )

# ──────────────────────────────────────────────────────────
# IOC EXTRACTION
# ──────────────────────────────────────────────────────────

@router.get("/iocs/extract")
def extract_iocs_from_text(text: str, current_user=Depends(get_current_active_user)):
    iocs = AdvancedThreatIntel.extract_iocs(text)
    return {"iocs": iocs, "total": sum(len(v) for v in iocs.values())}

@router.get("/feed/{feed_id}/scrape")
async def scrape_feed_content(
    feed_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    feed = db.query(ThreatFeed).filter(ThreatFeed.id == feed_id).first()
    if not feed:
        raise HTTPException(status_code=404, detail="Feed not found")
    if not feed.link:
        return {"feed": {"id": feed.id, "title": feed.title}, "scraped_content": {"scraped": False, "error": "No URL"}}
    scraped_data = await AdvancedThreatIntel.scrape_source_content(feed.link)
    return {
        "feed": {"id": feed.id, "title": feed.title, "summary": feed.summary, "link": feed.link, "source": feed.source, "category": feed.category, "published_date": feed.published_date.isoformat() if feed.published_date else None},
        "scraped_content": scraped_data
    }

# ──────────────────────────────────────────────────────────
# MARK FEED READ
# ──────────────────────────────────────────────────────────

@router.post("/feeds/{feed_id}/read")
def mark_feed_read(
    feed_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    feed = db.query(ThreatFeed).filter(ThreatFeed.id == feed_id).first()
    if not feed:
        raise HTTPException(status_code=404, detail="Feed not found")
    feed.is_read = True
    db.commit()
    return {"success": True}
