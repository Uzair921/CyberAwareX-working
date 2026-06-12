from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List
from datetime import datetime
import uuid
from app.database.database import get_db
from app.models.campaign import Campaign, CampaignStatus
from app.models.email_template import EmailTemplate
from app.models.user import User
from app.models.organization import Organization
from app.models.department import Department
from app.models.campaign_event import CampaignEvent
from app.services.email_service import EmailService
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/v1/campaigns", tags=["Phishing Campaigns"])

@router.get("/")
def get_campaigns(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    status: Optional[str] = None,
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Campaign)
    
    if status:
        query = query.filter(Campaign.status == status)
    if organization_id:
        query = query.filter(Campaign.organization_id == organization_id)
    elif current_user.role != 'super_admin':
        query = query.filter(Campaign.created_by == current_user.id)
    
    campaigns = query.offset(skip).limit(limit).all()
    
    total = db.query(Campaign).count()
    active = db.query(Campaign).filter(Campaign.status == CampaignStatus.ACTIVE).count()
    completed = db.query(Campaign).filter(Campaign.status == CampaignStatus.COMPLETED).count()
    scheduled = db.query(Campaign).filter(Campaign.status == CampaignStatus.SCHEDULED).count()
    draft = db.query(Campaign).filter(Campaign.status == CampaignStatus.DRAFT).count()
    
    return {
        "campaigns": campaigns,
        "stats": {
            "total": total,
            "active": active,
            "completed": completed,
            "scheduled": scheduled,
            "draft": draft
        }
    }

@router.get("/stats")
def get_campaign_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    total_sent = db.query(func.sum(Campaign.sent_count)).scalar() or 0
    total_opened = db.query(func.sum(Campaign.opened_count)).scalar() or 0
    total_clicked = db.query(func.sum(Campaign.clicked_count)).scalar() or 0
    
    stats = {
        "total": db.query(Campaign).count(),
        "active": db.query(Campaign).filter(Campaign.status == CampaignStatus.ACTIVE).count(),
        "completed": db.query(Campaign).filter(Campaign.status == CampaignStatus.COMPLETED).count(),
        "scheduled": db.query(Campaign).filter(Campaign.status == CampaignStatus.SCHEDULED).count(),
        "draft": db.query(Campaign).filter(Campaign.status == CampaignStatus.DRAFT).count(),
        "total_sent": total_sent,
        "total_opened": total_opened,
        "total_clicked": total_clicked,
        "avg_open_rate": round((total_opened / total_sent * 100) if total_sent > 0 else 0, 2),
        "avg_click_rate": round((total_clicked / total_sent * 100) if total_sent > 0 else 0, 2)
    }
    
    return stats

@router.post("/")
def create_campaign(
    campaign_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Handle template_id - could be name or UUID
    template_id = campaign_data.get('template_id')
    if template_id:
        # Check if it's a template name (for prebuilt)
        template = db.query(EmailTemplate).filter(EmailTemplate.name == template_id).first()
        if template:
            template_id = template.id
    
    # Handle organization_id - if empty string or None, set to None
    org_id = campaign_data.get('organization_id')
    if not org_id or org_id == '':
        org_id = None
    
    new_campaign = Campaign(
        id=str(uuid.uuid4()),
        name=campaign_data.get('name'),
        description=campaign_data.get('description'),
        template_id=template_id,
        status=CampaignStatus.DRAFT,
        scheduled_at=datetime.fromisoformat(campaign_data['scheduled_at']) if campaign_data.get('scheduled_at') else None,
        target_organizations=campaign_data.get('target_organizations', []),
        target_departments=campaign_data.get('target_departments', []),
        target_designations=campaign_data.get('target_designations', []),
        created_by=current_user.id,
        organization_id=org_id
    )
    
    db.add(new_campaign)
    db.commit()
    db.refresh(new_campaign)
    
    return new_campaign
