from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime, timezone
import uuid
from app.database.database import get_db
from app.models.org_invitation import OrgInvitation
from app.models.organization import Organization
from app.models.user import User
from app.schemas.invitation import InvitationInfo, AcceptInvitation
from app.utils.security import hash_password
from app.core.roles import ORG_ADMIN

router = APIRouter(prefix="/api/v1/invitations", tags=["Invitations"])


@router.get("/{token}", response_model=InvitationInfo)
def get_invitation_info(token: str, db: Session = Depends(get_db)):
    """Public endpoint: check if an invitation token is valid and get basic info to show on the accept page."""
    invite = db.query(OrgInvitation).filter(OrgInvitation.token == token).first()
    if not invite:
        raise HTTPException(status_code=404, detail="Invitation not found")

    org = db.query(Organization).filter(Organization.id == invite.organization_id).first()
    is_valid = (not invite.is_used) and invite.expires_at > datetime.now(timezone.utc)

    return {
        "organization_name": org.name if org else "Unknown Organization",
        "email": invite.email,
        "valid": is_valid,
    }


@router.post("/{token}/accept")
def accept_invitation(token: str, data: AcceptInvitation, db: Session = Depends(get_db)):
    """Public endpoint: accept an invitation and create the org_admin account."""
    invite = db.query(OrgInvitation).filter(OrgInvitation.token == token).first()
    if not invite:
        raise HTTPException(status_code=404, detail="Invitation not found")
    if invite.is_used:
        raise HTTPException(status_code=400, detail="This invitation has already been used")
    if invite.expires_at <= datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="This invitation has expired")

    existing = db.query(User).filter(User.email == invite.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="A user with this email already exists")

    new_admin = User(
        id=str(uuid.uuid4()),
        username=invite.email.split("@")[0],
        email=invite.email,
        full_name=data.full_name,
        hashed_password=hash_password(data.password),
        role=ORG_ADMIN,
        organization_id=invite.organization_id,
        is_active=True
    )
    db.add(new_admin)
    invite.is_used = True
    db.commit()

    return {"message": "Account created successfully. You can now log in."}
