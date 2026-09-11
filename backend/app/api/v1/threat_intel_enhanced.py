from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.models.threat_intel import ThreatIncident, ThreatFeed
from app.services.enhanced_report_generator import EnhancedReportGenerator
from fastapi.responses import Response
import re

router = APIRouter(prefix="/api/v1/threat-intel", tags=["Threat Intelligence"])

@router.get("/incidents/public")
@router.get("/incidents/public/")
def get_public_incidents(
    limit: int = 20,
    db: Session = Depends(get_db)
):
    """Get public incidents without authentication"""
    incidents = db.query(ThreatIncident).order_by(
        ThreatIncident.published_date.desc()
    ).limit(limit).all()
    
    return {
        "incidents": [
            {
                "id": i.id,
                "title": i.title,
                "severity": i.severity,
                "source": i.source,
                "published_date": i.published_date.isoformat() if i.published_date else None
            } for i in incidents
        ],
        "total": len(incidents)
    }

@router.get("/feeds/public")
@router.get("/feeds/public/")
def get_public_feeds(
    limit: int = 20,
    db: Session = Depends(get_db)
):
    """Get public feeds without authentication"""
    feeds = db.query(ThreatFeed).order_by(
        ThreatFeed.published_date.desc()
    ).limit(limit).all()
    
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
                "is_read": f.is_read
            } for f in feeds
        ],
        "total": len(feeds)
    }

@router.get("/incident/{incident_id}/enhanced-report")
def generate_enhanced_report(
    incident_id: str,
    db: Session = Depends(get_db)
):
    """Generate complete enhanced report with rich data - No auth required"""
    incident = db.query(ThreatIncident).filter(ThreatIncident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    incident_data = {
        "id": incident.id,
        "title": incident.title,
        "description": incident.description,
        "severity": incident.severity,
        "source": incident.source,
        "source_url": incident.source_url,
        "status": incident.status,
        "published_date": incident.published_date.isoformat() if incident.published_date else None,
        "mitigation": incident.mitigation,
        "indicators": incident.indicators or []
    }
    
    text = (incident.description or "") + " " + (" ".join(incident.indicators) if incident.indicators else "")
    
    iocs = {
        "ips": list(set(re.findall(r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b', text))),
        "domains": list(set(re.findall(r'\b(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b', text))),
        "urls": list(set(re.findall(r'https?://[^\s<>"\'{}|\\^`\[\]]+', text))),
        "hashes": list(set(re.findall(r'\b[a-fA-F0-9]{32,64}\b', text))),
        "emails": list(set(re.findall(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', text)))
    }
    iocs["ips"] = [ip for ip in iocs["ips"] if not ip.startswith('0.') and not ip.startswith('255.')]
    
    result = EnhancedReportGenerator.generate_complete_report(incident_data, iocs)
    
    return {
        "incident": incident_data,
        "iocs": iocs,
        "report": result.get('report', 'No report generated'),
        "format": "markdown"
    }

@router.get("/incident/{incident_id}/enhanced-report/download")
def download_enhanced_report(
    incident_id: str,
    db: Session = Depends(get_db)
):
    """Download enhanced report as markdown file - No auth required"""
    incident = db.query(ThreatIncident).filter(ThreatIncident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    incident_data = {
        "id": incident.id,
        "title": incident.title,
        "description": incident.description,
        "severity": incident.severity,
        "source": incident.source,
        "source_url": incident.source_url,
        "status": incident.status,
        "published_date": incident.published_date.isoformat() if incident.published_date else None,
        "mitigation": incident.mitigation,
        "indicators": incident.indicators or []
    }
    
    text = (incident.description or "") + " " + (" ".join(incident.indicators) if incident.indicators else "")
    
    iocs = {
        "ips": list(set(re.findall(r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b', text))),
        "domains": list(set(re.findall(r'\b(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b', text))),
        "urls": list(set(re.findall(r'https?://[^\s<>"\'{}|\\^`\[\]]+', text))),
        "hashes": list(set(re.findall(r'\b[a-fA-F0-9]{32,64}\b', text))),
        "emails": list(set(re.findall(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', text)))
    }
    iocs["ips"] = [ip for ip in iocs["ips"] if not ip.startswith('0.') and not ip.startswith('255.')]
    
    result = EnhancedReportGenerator.generate_complete_report(incident_data, iocs)
    
    return Response(
        content=result.get('report', 'No report generated'),
        media_type="text/markdown",
        headers={
            "Content-Disposition": f"attachment; filename=enhanced_incident_report_{incident_id[:8]}.md"
        }
    )
