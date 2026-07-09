from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.models.threat_intel import ThreatFeed
from app.services.threat_feed_report import ThreatFeedReport
from fastapi.responses import Response
import json

router = APIRouter(prefix="/api/v1/threat-feed", tags=["Threat Feed Reports"])

@router.get("/{feed_id}/report")
def generate_feed_report(
    feed_id: str,
    db: Session = Depends(get_db)
):
    """Generate comprehensive report for a threat feed with web scraping"""
    feed = db.query(ThreatFeed).filter(ThreatFeed.id == feed_id).first()
    if not feed:
        raise HTTPException(status_code=404, detail="Feed not found")
    
    feed_data = {
        "id": feed.id,
        "title": feed.title,
        "summary": feed.summary,
        "link": feed.link,
        "source": feed.source,
        "category": feed.category,
        "published_date": feed.published_date.isoformat() if feed.published_date else None,
        "is_read": feed.is_read
    }
    
    # Scrape content
    scraped_data = {"scraped": {}}
    if feed.link:
        scraped_result = ThreatFeedReport.scrape_feed_content(feed.link)
        scraped_data["scraped"] = scraped_result
    
    # Generate report
    report = ThreatFeedReport.generate_feed_report(feed_data, scraped_data)
    
    return {
        "feed": feed_data,
        "scraped": scraped_data.get("scraped", {}),
        "report": report,
        "format": "markdown"
    }

@router.get("/{feed_id}/report/download")
def download_feed_report(
    feed_id: str,
    db: Session = Depends(get_db)
):
    """Download threat feed report as markdown"""
    feed = db.query(ThreatFeed).filter(ThreatFeed.id == feed_id).first()
    if not feed:
        raise HTTPException(status_code=404, detail="Feed not found")
    
    feed_data = {
        "id": feed.id,
        "title": feed.title,
        "summary": feed.summary,
        "link": feed.link,
        "source": feed.source,
        "category": feed.category,
        "published_date": feed.published_date.isoformat() if feed.published_date else None,
        "is_read": feed.is_read
    }
    
    scraped_data = {"scraped": {}}
    if feed.link:
        scraped_result = ThreatFeedReport.scrape_feed_content(feed.link)
        scraped_data["scraped"] = scraped_result
    
    report = ThreatFeedReport.generate_feed_report(feed_data, scraped_data)
    
    return Response(
        content=report,
        media_type="text/markdown; charset=utf-8",
        headers={
            "Content-Disposition": f"attachment; filename=feed_report_{feed_id[:8]}.md",
            "Content-Type": "text/markdown; charset=utf-8"
        }
    )

@router.get("/{feed_id}/scrape")
def scrape_feed_url(
    feed_id: str,
    db: Session = Depends(get_db)
):
    """Scrape and return content from feed URL"""
    feed = db.query(ThreatFeed).filter(ThreatFeed.id == feed_id).first()
    if not feed:
        raise HTTPException(status_code=404, detail="Feed not found")
    
    if not feed.link:
        return {"error": "No URL available", "success": False}
    
    result = ThreatFeedReport.scrape_feed_content(feed.link)
    return result
