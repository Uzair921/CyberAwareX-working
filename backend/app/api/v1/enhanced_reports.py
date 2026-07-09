from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.models.threat_intel import ThreatIncident
from app.services.enhanced_report_generator import EnhancedReportGenerator
from fastapi.responses import Response
import re

router = APIRouter(prefix="/api/v1/enhanced", tags=["Enhanced Reports"])

@router.get("/test")
def test_endpoint():
    """Test endpoint to verify router is working"""
    return {"status": "ok", "message": "Enhanced reports router is working"}

@router.get("/incident/{incident_id}")
def generate_enhanced_report(
    incident_id: str,
    db: Session = Depends(get_db)
):
    """Generate enhanced report - No authentication required"""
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

@router.get("/incident/{incident_id}/download")
def download_enhanced_report(
    incident_id: str,
    db: Session = Depends(get_db)
):
    """Download enhanced report as markdown file"""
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
    report_content = result.get('report', 'No report generated')
    
    return Response(
        content=report_content,
        media_type="text/markdown; charset=utf-8",
        headers={
            "Content-Disposition": f"attachment; filename=enhanced_incident_report_{incident_id[:8]}.md",
            "Content-Type": "text/markdown; charset=utf-8"
        }
    )

# Add HEAD method support using the same endpoint
@router.head("/incident/{incident_id}/download")
def download_enhanced_report_head(
    incident_id: str,
    db: Session = Depends(get_db)
):
    """HEAD request support for download"""
    incident = db.query(ThreatIncident).filter(ThreatIncident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    # Generate the report to get content length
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
    report_content = result.get('report', 'No report generated')
    
    return Response(
        content=None,
        media_type="text/markdown; charset=utf-8",
        headers={
            "Content-Disposition": f"attachment; filename=enhanced_incident_report_{incident_id[:8]}.md",
            "Content-Type": "text/markdown; charset=utf-8",
            "Content-Length": str(len(report_content.encode('utf-8')))
        }
    )
