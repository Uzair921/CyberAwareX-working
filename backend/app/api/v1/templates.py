from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime
import uuid
import json
from app.database.database import get_db
from app.models.email_template import EmailTemplate
from app.models.user import User
from app.utils.security import get_current_active_user

router = APIRouter(prefix="/api/v1/templates", tags=["Email Templates"])

@router.get("/")
def get_templates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all templates from database"""
    
    all_templates = db.query(EmailTemplate).all()
    
    result = []
    for template in all_templates:
        attachments = []
        if template.attachments:
            try:
                attachments = json.loads(template.attachments)
            except:
                attachments = []
                
        result.append({
            "id": template.id,
            "name": template.name,
            "subject": template.subject,
            "category": template.category,
            "difficulty": template.difficulty,
            "from_name": template.from_name,
            "from_email": template.from_email,
            "content": template.content,
            "plain_text": template.plain_text,
            "is_prebuilt": template.is_prebuilt,
            "is_ai_generated": template.is_ai_generated,
            "attack_type": template.attack_type,
            "usage_count": template.usage_count or 0,
            "attachments": attachments,
            "created_by": template.created_by,
            "created_at": template.created_at.isoformat() if template.created_at else None,
            "updated_at": template.updated_at.isoformat() if template.updated_at else None
        })

    return {
        "templates": result,
        "total": len(result)
    }

@router.post("/")
def create_template(
    template_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new template"""
    
    attachments_json = json.dumps(template_data.get('attachments', []))
    
    new_template = EmailTemplate(
        id=str(uuid.uuid4()),
        name=template_data.get('name', 'Untitled Template'),
        subject=template_data.get('subject', 'No Subject'),
        content=template_data.get('content', ''),
        plain_text=template_data.get('plain_text', ''),
        category=template_data.get('category', 'custom'),
        difficulty=template_data.get('difficulty', 'medium'),
        from_name=template_data.get('from_name', ''),
        from_email=template_data.get('from_email', ''),
        is_prebuilt=template_data.get('is_prebuilt', False),
        is_ai_generated=template_data.get('is_ai_generated', False),
        attack_type=template_data.get('attack_type', 'email_phishing'),
        created_by=current_user.id,
        attachments=attachments_json,
        usage_count=0
    )

    db.add(new_template)
    db.commit()
    db.refresh(new_template)

    return {
        "id": new_template.id,
        "name": new_template.name,
        "subject": new_template.subject,
        "created_at": new_template.created_at.isoformat() if new_template.created_at else None,
        "message": "Template created successfully"
    }

@router.put("/{template_id}")
def update_template(
    template_id: str,
    template_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update an existing template"""
    
    template = db.query(EmailTemplate).filter(EmailTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    updatable_fields = [
        'name', 'subject', 'content', 'plain_text', 
        'category', 'difficulty', 'from_name', 'from_email',
        'is_ai_generated', 'attack_type'
    ]
    
    for field in updatable_fields:
        if field in template_data:
            setattr(template, field, template_data[field])
    
    if 'attachments' in template_data:
        template.attachments = json.dumps(template_data['attachments'])
    
    template.updated_at = datetime.now()

    db.commit()
    db.refresh(template)
    
    return {
        "message": "Template updated successfully",
        "id": template.id,
        "name": template.name
    }

@router.delete("/{template_id}")
def delete_template(
    template_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete a template"""
    
    template = db.query(EmailTemplate).filter(EmailTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    db.delete(template)
    db.commit()
    
    return {"message": "Template deleted successfully"}


# ---------------------------------------------------------------
# TI → Template generation endpoints
# ---------------------------------------------------------------
from pydantic import BaseModel, Field
from typing import Dict, Any, List

class GenerateFromTIRequest(BaseModel):
    source_type: str = Field(..., description="incident | feed | apt | cve | analysis")
    source_id: Optional[str] = None
    org_id: Optional[str] = None
    save: bool = False
    description: Optional[str] = ""
    severity: Optional[str] = "high"
    analysis: Optional[Dict[str, Any]] = None


class BulkGenerateRequest(BaseModel):
    days: int = 7
    limit: int = 5
    min_severity: str = "high"
    org_id: Optional[str] = None
    save: bool = False


@router.post("/generate-from-ti", summary="Generate phishing template from Threat Intelligence")
async def generate_from_ti(
    payload: GenerateFromTIRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    from app.services.threat_to_template_service import ThreatToTemplateService

    source = payload.source_type.lower().strip()

    if source == "incident":
        if not payload.source_id:
            raise HTTPException(status_code=400, detail="source_id required for incident")
        result = await ThreatToTemplateService.generate_from_incident(
            incident_id=payload.source_id,
            db=db,
            org_id=payload.org_id,
            save=payload.save,
            created_by=str(current_user.id),
        )
    elif source == "feed":
        if not payload.source_id:
            raise HTTPException(status_code=400, detail="source_id required for feed")
        result = await ThreatToTemplateService.generate_from_feed(
            feed_id=payload.source_id,
            db=db,
            org_id=payload.org_id,
            save=payload.save,
            created_by=str(current_user.id),
        )
    elif source == "apt":
        if not payload.source_id:
            raise HTTPException(status_code=400, detail="source_id required for apt")
        result = await ThreatToTemplateService.generate_from_apt(
            apt_id=payload.source_id,
            db=db,
            org_id=payload.org_id,
            save=payload.save,
            created_by=str(current_user.id),
        )
    elif source == "cve":
        if not payload.source_id:
            raise HTTPException(status_code=400, detail="source_id (CVE ID) required")
        result = await ThreatToTemplateService.generate_from_cve(
            cve_id=payload.source_id,
            description=payload.description or "",
            severity=payload.severity or "high",
            db=db,
            org_id=payload.org_id,
            save=payload.save,
            created_by=str(current_user.id),
        )
    elif source == "analysis":
        if not payload.analysis:
            raise HTTPException(status_code=400, detail="analysis object required")
        result = await ThreatToTemplateService.generate_from_analysis(
            analysis=payload.analysis,
            db=db,
            org_id=payload.org_id,
            save=payload.save,
            created_by=str(current_user.id),
        )
    else:
        raise HTTPException(status_code=400, detail=f"Invalid source_type: {payload.source_type}")

    if not result.get("success"):
        raise HTTPException(status_code=404, detail=result.get("error", "Generation failed"))

    return result


@router.post("/generate-from-recent-ti", summary="Bulk-generate templates from recent high-severity incidents")
async def generate_from_recent_ti(
    payload: BulkGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    from app.services.threat_to_template_service import ThreatToTemplateService

    result = await ThreatToTemplateService.bulk_generate_from_recent(
        db=db,
        days=payload.days,
        limit=payload.limit,
        min_severity=payload.min_severity,
        org_id=payload.org_id,
        save=payload.save,
        created_by=str(current_user.id),
    )
    return result
