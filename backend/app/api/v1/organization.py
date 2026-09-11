from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
import os
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from app.database.database import get_db
from app.models.organization import Organization
from app.models.user import User
from app.models.department import Department
from app.models.branch import Branch
from app.utils.security import get_current_active_user, hash_password
from app.schemas.organization import OrganizationCreate, OrganizationResponse
from app.core.roles import SUPER_ADMIN, ORG_ADMIN
from app.models.feature import Feature
from app.models.organization_feature import OrganizationFeature
from app.schemas.feature import OrganizationFeaturesUpdate, OrganizationFeatureResponse
from app.schemas.organization import OrgAdminCreate, OrgAdminUpdate, OrgAdminResponse
from app.schemas.invitation import InviteAdminRequest
from app.models.org_invitation import OrgInvitation
from app.services.email_service import EmailService
from datetime import datetime, timedelta
import secrets
from app.schemas.invitation import InviteAdminRequest
from app.models.org_invitation import OrgInvitation
from app.services.email_service import EmailService
from app.core.config import settings
from datetime import datetime, timedelta
import secrets
import uuid

router = APIRouter(prefix="/api/v1/organizations", tags=["Organizations"])

@router.get("/")
def get_organizations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all organizations with counts"""
    if current_user.role == 'super_admin':
        organizations = db.query(Organization).all()
    elif current_user.role == 'org_admin' and current_user.organization_id:
        organizations = db.query(Organization).filter(Organization.id == current_user.organization_id).all()
    else:
        return []

    result = []
    for org in organizations:
        dept_count = db.query(Department).filter(Department.organization_id == org.id, Department.is_active == True).count()
        user_count = db.query(User).filter(User.organization_id == org.id, User.is_active == True).count()
        branch_count = db.query(Branch).filter(Branch.organization_id == org.id, Branch.is_active == True).count()
        
        result.append({
            "id": org.id,
            "name": org.name,
            "legal_name": org.legal_name,
            "display_name": org.display_name,
            "logo_url": org.logo_url,
            "entity_type": org.entity_type,
            "sector": org.sector,
            "custom_sector": org.custom_sector,
            "classification_type": org.classification_type,
            "hq_country": org.hq_country,
            "hq_city": org.hq_city,
            "hq_address": org.hq_address,
            "primary_email": org.primary_email,
            "secondary_email": org.secondary_email,
            "primary_phone": org.primary_phone,
            "mobile": org.mobile,
            "website": org.website,
            "is_multinational": org.is_multinational,
            "established_year": org.established_year,
            "is_active": org.is_active,
            "description": org.description,
            "notes": org.notes,
            "total_departments": dept_count,
            "total_users": user_count,
            "total_branches": branch_count,
            "created_at": org.created_at
        })
    
    return result

@router.get("/stats")
def get_organization_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get organization statistics (super_admin only)"""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can view organization stats")

    total_orgs = db.query(Organization).count()
    active_orgs = db.query(Organization).filter(Organization.is_active == True).count()

    return {
        "total_organizations": total_orgs,
        "active_organizations": active_orgs
    }

@router.post("/", response_model=OrganizationResponse)
def create_organization(
    org_data: OrganizationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new organization. Optionally creates an org_admin user in the same request."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin access required")

    if org_data.org_admin_email:
        existing_admin = db.query(User).filter(User.email == org_data.org_admin_email).first()
        if existing_admin:
            raise HTTPException(status_code=400, detail="A user with this org_admin_email already exists")

    new_org = Organization(
        id=str(uuid.uuid4()),
        name=org_data.name,
        legal_name=org_data.legal_name,
        display_name=org_data.display_name,
        entity_type=org_data.entity_type or "company",
        sector=org_data.sector,
        custom_sector=org_data.custom_sector,
        classification_type=org_data.classification_type or "private",
        hq_country=org_data.hq_country or "Pakistan",
        hq_city=org_data.hq_city,
        hq_address=org_data.hq_address,
        primary_email=org_data.primary_email,
        secondary_email=org_data.secondary_email,
        primary_phone=org_data.primary_phone,
        mobile=org_data.mobile,
        website=org_data.website,
        is_multinational=org_data.is_multinational or False,
        established_year=org_data.established_year,
        is_active=True,
        description=org_data.description,
        notes=org_data.notes
    )
    db.add(new_org)
    db.commit()
    db.refresh(new_org)

    if org_data.org_admin_email:
        org_admin_user = User(
            id=str(uuid.uuid4()),
            username=org_data.org_admin_email.split("@")[0],
            email=org_data.org_admin_email,
            full_name=org_data.org_admin_full_name or f"{new_org.name} Admin",
            hashed_password=hash_password(org_data.org_admin_password or "changeme123"),
            role=ORG_ADMIN,
            organization_id=new_org.id,
            is_active=True
        )
        db.add(org_admin_user)
        db.commit()
    return new_org

@router.put("/{org_id}", response_model=OrganizationResponse)
def update_organization(
    org_id: str,
    org_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update an organization"""
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    if current_user.role == 'org_admin' and current_user.organization_id != org_id:
        raise HTTPException(status_code=403, detail="Access denied")

    for key, value in org_data.items():
        if hasattr(org, key) and key not in ['id', 'created_at', 'updated_at']:
            setattr(org, key, value)

    db.commit()
    db.refresh(org)
    dept_count = db.query(Department).filter(Department.organization_id == org.id, Department.is_active == True).count()
    user_count = db.query(User).filter(User.organization_id == org.id, User.is_active == True).count()
    branch_count = db.query(Branch).filter(Branch.organization_id == org.id, Branch.is_active == True).count()
    return {"id": org.id, "name": org.name, "legal_name": org.legal_name, "display_name": org.display_name, "logo_url": org.logo_url, "sector": org.sector, "hq_country": org.hq_country, "hq_city": org.hq_city, "primary_email": org.primary_email, "website": org.website, "is_active": org.is_active, "total_branches": branch_count, "total_departments": dept_count, "total_users": user_count, "created_at": org.created_at}

@router.delete("/{org_id}")
def delete_organization(
    org_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete an organization"""
    if current_user.role != 'super_admin':
        raise HTTPException(status_code=403, detail="Super admin access required")

    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    db.query(OrganizationFeature).filter(OrganizationFeature.organization_id == org_id).delete()
    db.delete(org)
    db.commit()
    return {"message": "Organization deleted"}

@router.get("/{org_id}")
def get_organization(
    org_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a single organization with counts"""
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    if current_user.role == 'org_admin' and current_user.organization_id != org_id:
        raise HTTPException(status_code=403, detail="Access denied")

    dept_count = db.query(Department).filter(Department.organization_id == org.id, Department.is_active == True).count()
    user_count = db.query(User).filter(User.organization_id == org.id, User.is_active == True).count()
    branch_count = db.query(Branch).filter(Branch.organization_id == org.id, Branch.is_active == True).count()

    return {
        "id": org.id,
        "name": org.name,
        "legal_name": org.legal_name,
        "display_name": org.display_name,
        "logo_url": org.logo_url,
        "entity_type": org.entity_type,
        "sector": org.sector,
        "custom_sector": org.custom_sector,
        "classification_type": org.classification_type,
        "hq_country": org.hq_country,
        "hq_city": org.hq_city,
        "hq_address": org.hq_address,
        "primary_email": org.primary_email,
        "secondary_email": org.secondary_email,
        "primary_phone": org.primary_phone,
        "mobile": org.mobile,
        "website": org.website,
        "is_multinational": org.is_multinational,
        "established_year": org.established_year,
        "is_active": org.is_active,
        "description": org.description,
        "notes": org.notes,
        "total_departments": dept_count,
        "total_users": user_count,
        "total_branches": branch_count,
        "created_at": org.created_at
    }


@router.get("/{org_id}/features", response_model=list[OrganizationFeatureResponse])
def get_organization_features(
    org_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get the feature assignments for a specific organization."""
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    if current_user.role == SUPER_ADMIN:
        pass
    elif current_user.role == ORG_ADMIN and current_user.organization_id == org_id:
        pass
    else:
        raise HTTPException(status_code=403, detail="Access denied")

    all_features = db.query(Feature).filter(Feature.is_active == True).all()
    assignments = {
        of.feature_id: of
        for of in db.query(OrganizationFeature).filter(OrganizationFeature.organization_id == org_id).all()
    }

    result = []
    for feat in all_features:
        assignment = assignments.get(feat.id)
        result.append({
            "feature_id": feat.id,
            "feature_key": feat.key,
            "feature_name": feat.name,
            "feature_category": feat.category,
            "access_level": assignment.access_level if assignment else "none",
            "usage_limit": assignment.usage_limit if assignment else None,
            "usage_period": assignment.usage_period if assignment else None,
            "usage_count": assignment.usage_count if assignment else 0,
            "expires_at": assignment.expires_at if assignment else None,
        })
    return result


@router.put("/{org_id}/features")
def update_organization_features(
    org_id: str,
    payload: OrganizationFeaturesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update feature assignments for an organization. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can manage feature assignments")

    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    for item in payload.assignments:
        feature = db.query(Feature).filter(Feature.id == item.feature_id).first()
        if not feature:
            continue

        existing = db.query(OrganizationFeature).filter(
            OrganizationFeature.organization_id == org_id,
            OrganizationFeature.feature_id == item.feature_id
        ).first()

        if existing:
            existing.access_level = item.access_level
            existing.usage_limit = item.usage_limit
            existing.usage_period = item.usage_period
            existing.expires_at = item.expires_at
        else:
            db.add(OrganizationFeature(
                id=str(uuid.uuid4()),
                organization_id=org_id,
                feature_id=item.feature_id,
                access_level=item.access_level,
                usage_limit=item.usage_limit,
                usage_period=item.usage_period,
                expires_at=item.expires_at,
            ))

    db.commit()
    return {"message": "Feature assignments updated successfully"}


@router.get("/{org_id}/admins", response_model=list[OrgAdminResponse])
def list_org_admins(
    org_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """List all org_admin users for a specific organization. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can manage organization admins")
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return db.query(User).filter(User.organization_id == org_id, User.role == ORG_ADMIN).all()


@router.post("/{org_id}/admins", response_model=OrgAdminResponse)
def create_org_admin(
    org_id: str,
    admin_data: OrgAdminCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new org_admin user for an organization. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can manage organization admins")
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    existing = db.query(User).filter(User.email == admin_data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="A user with this email already exists")
    new_admin = User(
        id=str(uuid.uuid4()),
        username=admin_data.email.split("@")[0],
        email=admin_data.email,
        full_name=admin_data.full_name,
        hashed_password=hash_password(admin_data.password),
        role=ORG_ADMIN,
        organization_id=org_id,
        is_active=True
    )
    db.add(new_admin)
    db.commit()
    db.refresh(new_admin)
    return new_admin


@router.put("/{org_id}/admins/{admin_id}", response_model=OrgAdminResponse)
def update_org_admin(
    org_id: str,
    admin_id: str,
    admin_data: OrgAdminUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update an org_admin's details (name, email, active status, password). Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can manage organization admins")
    admin = db.query(User).filter(User.id == admin_id, User.organization_id == org_id, User.role == ORG_ADMIN).first()
    if not admin:
        raise HTTPException(status_code=404, detail="Organization admin not found")
    update_data = admin_data.model_dump(exclude_unset=True)
    if "password" in update_data:
        password = update_data.pop("password")
        if password:
            admin.hashed_password = hash_password(password)
    for key, value in update_data.items():
        setattr(admin, key, value)
    db.commit()
    db.refresh(admin)
    return admin


@router.delete("/{org_id}/admins/{admin_id}")
def delete_org_admin(
    org_id: str,
    admin_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Remove an org_admin from an organization. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can manage organization admins")
    admin = db.query(User).filter(User.id == admin_id, User.organization_id == org_id, User.role == ORG_ADMIN).first()
    if not admin:
        raise HTTPException(status_code=404, detail="Organization admin not found")
    db.delete(admin)
    db.commit()
    return {"message": "Organization admin removed"}


@router.get("/{org_id}/admins", response_model=list[OrgAdminResponse])
def list_org_admins(
    org_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """List all org_admin users for a specific organization. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can manage organization admins")
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return db.query(User).filter(User.organization_id == org_id, User.role == ORG_ADMIN).all()


@router.post("/{org_id}/admins", response_model=OrgAdminResponse)
def create_org_admin(
    org_id: str,
    admin_data: OrgAdminCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new org_admin user for an organization. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can manage organization admins")
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    existing = db.query(User).filter(User.email == admin_data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="A user with this email already exists")
    new_admin = User(
        id=str(uuid.uuid4()),
        username=admin_data.email.split("@")[0],
        email=admin_data.email,
        full_name=admin_data.full_name,
        hashed_password=hash_password(admin_data.password),
        role=ORG_ADMIN,
        organization_id=org_id,
        is_active=True
    )
    db.add(new_admin)
    db.commit()
    db.refresh(new_admin)
    return new_admin


@router.put("/{org_id}/admins/{admin_id}", response_model=OrgAdminResponse)
def update_org_admin(
    org_id: str,
    admin_id: str,
    admin_data: OrgAdminUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update an org_admin's details (name, email, active status, password). Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can manage organization admins")
    admin = db.query(User).filter(User.id == admin_id, User.organization_id == org_id, User.role == ORG_ADMIN).first()
    if not admin:
        raise HTTPException(status_code=404, detail="Organization admin not found")
    update_data = admin_data.model_dump(exclude_unset=True)
    if "password" in update_data:
        password = update_data.pop("password")
        if password:
            admin.hashed_password = hash_password(password)
    for key, value in update_data.items():
        setattr(admin, key, value)
    db.commit()
    db.refresh(admin)
    return admin


@router.delete("/{org_id}/admins/{admin_id}")
def delete_org_admin(
    org_id: str,
    admin_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Remove an org_admin from an organization. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can manage organization admins")
    admin = db.query(User).filter(User.id == admin_id, User.organization_id == org_id, User.role == ORG_ADMIN).first()
    if not admin:
        raise HTTPException(status_code=404, detail="Organization admin not found")
    db.delete(admin)
    db.commit()
    return {"message": "Organization admin removed"}


@router.post("/{org_id}/admins/invite")
async def invite_org_admin(
    org_id: str,
    invite_data: InviteAdminRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Send an invitation email so someone can create their own org_admin account. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can invite organization admins")

    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    existing = db.query(User).filter(User.email == invite_data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="A user with this email already exists")

    token = secrets.token_urlsafe(32)
    invite = OrgInvitation(
        id=str(uuid.uuid4()),
        token=token,
        organization_id=org_id,
        email=invite_data.email,
        expires_at=datetime.utcnow() + timedelta(days=7),
    )
    db.add(invite)
    db.commit()

    invite_link = f"http://192.168.18.100:3000/accept-invite/{token}"
    html_content = f"""
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
        <h2>You're invited to manage {org.name} on Defend Core One</h2>
        <p>You've been invited to become an organization admin for <strong>{org.name}</strong>.</p>
        <p>Click the link below to create your admin account:</p>
        <p><a href="{invite_link}" style="background:#3b82f6;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;">Accept Invitation</a></p>
        <p style="color:#64748b;font-size:12px;">This link expires in 7 days. If the button doesn't work, copy this link: {invite_link}</p>
    </div>
    """

    email_sent = await EmailService.send_email(
        to_email=invite_data.email,
        subject=f"Invitation to manage {org.name} on Defend Core One",
        html_content=html_content,
    )

    return {
        "message": "Invitation sent" if email_sent else "Invitation created, but email failed to send",
        "invite_link": invite_link,
        "email_sent": email_sent,
    }


@router.post("/{org_id}/logo")
async def upload_organization_logo(
    org_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Upload/replace the logo for an organization. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can update organization logos")

    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    allowed_extensions = {".png", ".jpg", ".jpeg", ".svg", ".webp"}
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in allowed_extensions:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, JPEG, WEBP, or SVG files are allowed")

    max_size = 2 * 1024 * 1024  # 2MB
    contents = await file.read()
    if len(contents) > max_size:
        raise HTTPException(status_code=400, detail="Logo file must be under 2MB")

    upload_dir = "uploads/logos"
    os.makedirs(upload_dir, exist_ok=True)
    filename = f"{org_id}{ext}"
    file_path = os.path.join(upload_dir, filename)

    with open(file_path, "wb") as f:
        f.write(contents)

    logo_url = f"/uploads/logos/{filename}"
    org.logo_url = logo_url
    db.commit()

    return {"logo_url": logo_url}
