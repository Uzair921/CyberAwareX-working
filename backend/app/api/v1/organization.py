from fastapi import APIRouter
from fastapi import Depends
from fastapi import HTTPException

from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.organization import Organization

from app.schemas.organization import (
    OrganizationCreate,
    OrganizationResponse
)

from app.services.organization_service import (
    create_organization,
    get_all_organizations
)

router = APIRouter(
    prefix="/api/v1/organizations",
    tags=["Organizations"]
)


@router.post(
    "/",
    response_model=OrganizationResponse
)
def create_org(
    org_data: OrganizationCreate,
    db: Session = Depends(get_db)
):
    org = create_organization(db, org_data)
    if not org:
        raise HTTPException(status_code=400, detail="Organization already exists")
    return org


@router.get(
    "/",
    response_model=list[OrganizationResponse]
)
def list_organizations(
    db: Session = Depends(get_db)
):
    return get_all_organizations(db)


@router.get(
    "/{org_id}",
    response_model=OrganizationResponse
)
def get_organization(
    org_id: str,
    db: Session = Depends(get_db)
):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return org


@router.put(
    "/{org_id}",
    response_model=OrganizationResponse
)
def update_organization(
    org_id: str,
    org_data: OrganizationCreate,
    db: Session = Depends(get_db)
):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    
    for key, value in org_data.dict().items():
        setattr(org, key, value)
    
    db.commit()
    db.refresh(org)
    return org


@router.delete("/{org_id}")
def delete_organization(
    org_id: str,
    db: Session = Depends(get_db)
):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    
    org.is_active = False
    db.commit()
    return {"message": "Organization deleted successfully"}
