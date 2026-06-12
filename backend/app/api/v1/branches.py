from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional, List
from app.database.database import get_db
from app.models.branch import Branch
from app.models.organization import Organization
from app.schemas.branch import BranchCreate, BranchResponse, BranchUpdate
import uuid
from datetime import datetime

router = APIRouter(prefix="/api/v1/branches", tags=["Branches"])

@router.get("/", response_model=List[BranchResponse])
def get_branches(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    search: Optional[str] = None,
    organization_id: Optional[str] = None,
    country: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Branch)
    
    if search:
        query = query.filter(
            or_(
                Branch.name.ilike(f"%{search}%"),
                Branch.country.ilike(f"%{search}%"),
                Branch.city.ilike(f"%{search}%")
            )
        )
    
    if organization_id:
        query = query.filter(Branch.organization_id == organization_id)
    if country:
        query = query.filter(Branch.country == country)
    if is_active is not None:
        query = query.filter(Branch.is_active == is_active)
    
    branches = query.offset(skip).limit(limit).all()
    
    # Enrich with organization names
    result = []
    for branch in branches:
        branch_dict = branch.__dict__.copy()
        org = db.query(Organization).filter(Organization.id == branch.organization_id).first()
        branch_dict['organization_name'] = org.name if org else None
        result.append(branch_dict)
    
    return result

@router.get("/{branch_id}", response_model=BranchResponse)
def get_branch(branch_id: str, db: Session = Depends(get_db)):
    branch = db.query(Branch).filter(Branch.id == branch_id).first()
    if not branch:
        raise HTTPException(status_code=404, detail="Branch not found")
    
    result = branch.__dict__.copy()
    org = db.query(Organization).filter(Organization.id == branch.organization_id).first()
    result['organization_name'] = org.name if org else None
    return result

@router.post("/", response_model=BranchResponse)
def create_branch(branch_data: BranchCreate, db: Session = Depends(get_db)):
    # Check if branch with same name exists for this organization
    existing = db.query(Branch).filter(
        Branch.organization_id == branch_data.organization_id,
        Branch.name == branch_data.name
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Branch with this name already exists")
    
    new_branch = Branch(
        id=str(uuid.uuid4()),
        organization_id=branch_data.organization_id,
        name=branch_data.name,
        code=branch_data.code,
        country=branch_data.country,
        city=branch_data.city,
        address=branch_data.address,
        branch_email=branch_data.branch_email,
        branch_phone=branch_data.branch_phone,
        timezone=branch_data.timezone,
        regional_head_id=branch_data.regional_head_id,
        is_active=branch_data.is_active,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )
    
    db.add(new_branch)
    db.commit()
    db.refresh(new_branch)
    
    # Update organization branch count
    org = db.query(Organization).filter(Organization.id == branch_data.organization_id).first()
    if org:
        org.total_branches = db.query(Branch).filter(Branch.organization_id == org.id).count()
        db.commit()
    
    return new_branch

@router.put("/{branch_id}", response_model=BranchResponse)
def update_branch(branch_id: str, branch_data: BranchUpdate, db: Session = Depends(get_db)):
    branch = db.query(Branch).filter(Branch.id == branch_id).first()
    if not branch:
        raise HTTPException(status_code=404, detail="Branch not found")
    
    for key, value in branch_data.dict(exclude_unset=True).items():
        setattr(branch, key, value)
    
    branch.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(branch)
    
    return branch

@router.delete("/{branch_id}")
def delete_branch(branch_id: str, db: Session = Depends(get_db)):
    branch = db.query(Branch).filter(Branch.id == branch_id).first()
    if not branch:
        raise HTTPException(status_code=404, detail="Branch not found")
    
    branch.is_active = False
    db.commit()
    
    # Update organization branch count
    org = db.query(Organization).filter(Organization.id == branch.organization_id).first()
    if org:
        org.total_branches = db.query(Branch).filter(Branch.organization_id == org.id, Branch.is_active == True).count()
        db.commit()
    
    return {"message": "Branch deleted successfully"}

@router.patch("/{branch_id}/activate")
def activate_branch(branch_id: str, db: Session = Depends(get_db)):
    branch = db.query(Branch).filter(Branch.id == branch_id).first()
    if not branch:
        raise HTTPException(status_code=404, detail="Branch not found")
    
    branch.is_active = True
    db.commit()
    return {"message": "Branch activated successfully"}
