from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from datetime import datetime
import uuid
from app.database.database import get_db
from app.models.campaign import Campaign, CampaignStatus
from app.models.user import User
from app.utils.security import get_current_active_user

router = APIRouter(prefix="/api/v1/campaigns", tags=["Phishing Campaigns"])

@router.get("/")
def get_campaigns(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    query = db.query(Campaign)
    
    if status:
        query = query.filter(Campaign.status == status)
    
    campaigns = query.offset(skip).limit(limit).all()
    
    return {
        "campaigns": [
            {
                "id": c.id,
                "name": c.name,
                "description": c.description,
                "status": c.status,
                "scheduled_at": c.scheduled_at.isoformat() if c.scheduled_at else None,
                "sent_count": c.sent_count or 0,
                "opened_count": c.opened_count or 0,
                "clicked_count": c.clicked_count or 0,
                "reported_count": c.reported_count or 0,
                "created_at": c.created_at.isoformat() if c.created_at else None
            } for c in campaigns
        ],
        "total": len(campaigns)
    }

@router.post("/")
def create_campaign(
    campaign_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    new_campaign = Campaign(
        id=str(uuid.uuid4()),
        name=campaign_data.get('name'),
        description=campaign_data.get('description'),
        template_id=campaign_data.get('template_id'),
        status=campaign_data.get('status', 'draft'),
        scheduled_at=datetime.fromisoformat(campaign_data['scheduled_at']) if campaign_data.get('scheduled_at') else None,
        target_organizations=campaign_data.get('target_organizations', []),
        target_departments=campaign_data.get('target_departments', []),
        target_designations=campaign_data.get('target_designations', []),
        created_by=current_user.id
    )
    
    db.add(new_campaign)
    db.commit()
    db.refresh(new_campaign)
    
    return {
        "id": new_campaign.id,
        "name": new_campaign.name,
        "status": new_campaign.status,
        "created_at": new_campaign.created_at.isoformat() if new_campaign.created_at else None
    }

@router.get("/{campaign_id}")
def get_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    campaign = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    return {
        "id": campaign.id,
        "name": campaign.name,
        "description": campaign.description,
        "status": campaign.status,
        "scheduled_at": campaign.scheduled_at.isoformat() if campaign.scheduled_at else None,
        "sent_count": campaign.sent_count or 0,
        "opened_count": campaign.opened_count or 0,
        "clicked_count": campaign.clicked_count or 0
    }

@router.put("/{campaign_id}")
def update_campaign(
    campaign_id: str,
    campaign_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    campaign = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    for key, value in campaign_data.items():
        if hasattr(campaign, key):
            setattr(campaign, key, value)
    
    db.commit()
    db.refresh(campaign)
    return {"message": "Campaign updated"}

@router.delete("/{campaign_id}")
def delete_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    campaign = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    db.delete(campaign)
    db.commit()
    return {"message": "Campaign deleted"}

@router.get("/stats")
def get_campaign_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    total = db.query(Campaign).count()
    active = db.query(Campaign).filter(Campaign.status == "active").count()
    completed = db.query(Campaign).filter(Campaign.status == "completed").count()
    scheduled = db.query(Campaign).filter(Campaign.status == "scheduled").count()
    draft = db.query(Campaign).filter(Campaign.status == "draft").count()
    
    total_sent = db.query(func.sum(Campaign.sent_count)).scalar() or 0
    total_opened = db.query(func.sum(Campaign.opened_count)).scalar() or 0
    total_clicked = db.query(func.sum(Campaign.clicked_count)).scalar() or 0
    
    return {
        "total": total,
        "active": active,
        "completed": completed,
        "scheduled": scheduled,
        "draft": draft,
        "total_sent": total_sent,
        "total_opened": total_opened,
        "total_clicked": total_clicked
    }
