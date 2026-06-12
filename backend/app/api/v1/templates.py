from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
import uuid
import re
import traceback
from typing import Optional
from app.database.database import get_db
from app.models.email_template import EmailTemplate
from app.models.user import User
from app.models.organization import Organization
from app.models.department import Department
from app.utils.security import get_current_user
from app.services.ai_research_service import AIResearchService

router = APIRouter(prefix="/api/v1/templates", tags=["Email Templates"])

@router.get("/")
def get_templates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    templates = db.query(EmailTemplate).order_by(EmailTemplate.created_at.desc()).all()
    
    result = []
    for t in templates:
        result.append({
            "id": t.id,
            "name": t.name,
            "subject": t.subject,
            "category": t.category,
            "difficulty": t.difficulty,
            "from_name": t.from_name,
            "from_email": t.from_email,
            "content": t.content,
            "is_prebuilt": t.is_prebuilt,
            "is_ai_generated": t.is_ai_generated,
            "usage_count": t.usage_count or 0,
            "attack_type": getattr(t, 'attack_type', 'email_phishing'),
            "created_at": str(t.created_at) if t.created_at else None
        })
    
    return {
        "templates": result,
        "total": len(result),
        "categories": ["phishing", "whaling", "social_media", "attachment", "custom"]
    }

@router.post("/")
def create_template(
    template_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        new_template = EmailTemplate(
            id=str(uuid.uuid4()),
            name=template_data.get('name', 'Untitled Template')[:255],
            subject=template_data.get('subject', '')[:500],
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
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        
        db.add(new_template)
        db.commit()
        db.refresh(new_template)
        
        return {"success": True, "id": new_template.id, "message": "Template saved successfully"}
    except Exception as e:
        db.rollback()
        print(f"Error creating template: {e}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/attack-types")
def get_attack_types():
    return {
        "attack_types": {
            "email_phishing": {"name": "Email Phishing", "difficulty": "easy", "description": "Standard email phishing attack"},
            "spear_phishing": {"name": "Spear Phishing", "difficulty": "hard", "description": "Targeted phishing attack"},
            "whaling": {"name": "Whaling", "difficulty": "expert", "description": "Executive targeted phishing"},
            "bec": {"name": "Business Email Compromise", "difficulty": "expert", "description": "Vendor payment fraud"},
            "attachment_phishing": {"name": "Attachment Phishing", "difficulty": "medium", "description": "Malicious attachment attack"}
        }
    }

@router.post("/ai/generate-bulk")
async def generate_bulk_templates(
    request: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Generate and auto-save multiple templates"""
    
    organization_id = request.get('organization_id')
    attack_type = request.get('attack_type', 'email_phishing')
    count = request.get('count', 10)
    
    if count > 20:
        count = 20
    if count < 1:
        count = 1
    
    print(f"Generating {count} templates for org: {organization_id}, attack_type: {attack_type}")
    
    # Prepare organization data
    org_data = {
        "name": "Company", 
        "sector": "General", 
        "departments": [], 
        "hq_country": "Global",
        "company_domain": "company"  # Add default domain
    }
    
    if organization_id:
        org = db.query(Organization).filter(Organization.id == organization_id).first()
        if org:
            departments = db.query(Department).filter(Department.organization_id == organization_id).all()
            
            # Create domain from company name
            company_domain = re.sub(r'[^a-zA-Z0-9]', '', org.name.lower())[:20] if org.name else "company"
            
            org_data = {
                "id": org.id,
                "name": org.name,
                "sector": org.sector or "General Business",
                "hq_country": org.hq_country or "Global",
                "departments": [{"id": d.id, "name": d.name} for d in departments],
                "company_domain": company_domain
            }
            print(f"Organization data: {org_data['name']} - {org_data['sector']} - domain: {company_domain}")
    
    # Generate templates
    templates = await AIResearchService.generate_bulk_templates(
        org_data=org_data,
        attack_type=attack_type,
        count=count
    )
    
    print(f"Generated {len(templates)} templates")
    
    # Auto-save each template to database
    saved_templates = []
    failed_count = 0
    
    for idx, template in enumerate(templates):
        try:
            # Ensure all required fields have values
            template_name = template.get('name', f'AI Generated Template {idx+1}')
            template_subject = template.get('subject', 'Action Required')
            template_content = template.get('content', '<p>Please verify your account.</p>')
            template_from_name = template.get('from_name', f'{org_data["name"]} Security')
            template_from_email = template.get('from_email', f'security@{org_data["company_domain"]}.com')
            template_difficulty = template.get('difficulty', 'medium')
            
            new_template = EmailTemplate(
                id=str(uuid.uuid4()),
                name=template_name[:255],
                subject=template_subject[:500],
                content=template_content,
                plain_text=template_content[:1000] if template_content else '',
                category=attack_type,
                difficulty=template_difficulty,
                from_name=template_from_name[:255],
                from_email=template_from_email[:255],
                is_prebuilt=False,
                is_ai_generated=True,
                attack_type=attack_type,
                created_by=current_user.id,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            db.add(new_template)
            db.flush()
            
            saved_templates.append({
                "id": new_template.id,
                "name": new_template.name,
                "subject": new_template.subject
            })
            print(f"Saved template {idx+1}: {new_template.name}")
            
        except Exception as e:
            failed_count += 1
            print(f"Error saving template {idx+1}: {e}")
            print(traceback.format_exc())
            continue
    
    # Commit all saved templates
    try:
        db.commit()
        print(f"Successfully committed {len(saved_templates)} templates to database")
    except Exception as e:
        db.rollback()
        print(f"Error committing to database: {e}")
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    return {
        "success": True,
        "generated_count": len(templates),
        "saved_count": len(saved_templates),
        "failed_count": failed_count,
        "templates": templates,
        "saved_templates": saved_templates,
        "organization": org_data['name'],
        "message": f"Successfully generated and saved {len(saved_templates)} out of {len(templates)} templates"
    }

@router.post("/ai/generate")
async def generate_single_template(
    request: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Generate and auto-save a single template"""
    
    request['count'] = 1
    result = await generate_bulk_templates(request, db, current_user)
    if result.get("templates") and len(result["templates"]) > 0:
        return result["templates"][0]
    return {"error": "Could not generate template"}
