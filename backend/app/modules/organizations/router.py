from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from app.database.database import get_db
from app.models.organization import Organization
from app.models.user import User
from app.core.roles import SUPER_ADMIN
from app.utils.rbac import require_roles

router = APIRouter(prefix="/api/v2/organizations", tags=["Organizations V2"])

@router.get("/")
def list_organizations_v2(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    search: Optional[str] = None,
    sector: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Advanced organization listing with filters"""
    query = db.query(Organization)
    
    if search:
        query = query.filter(Organization.name.ilike(f"%{search}%"))
    
    if sector:
        query = query.filter(Organization.sector == sector)
    
    organizations = query.offset(skip).limit(limit).all()
    
    # Update real-time counts
    for org in organizations:
        from app.models.department import Department
        org.total_departments = db.query(Department).filter(
            Department.organization_id == org.id,
            Department.is_active == True
        ).count()
        org.total_users = db.query(User).filter(
            User.organization_id == org.id,
            User.is_active == True
        ).count()
    
    return {
        "total": query.count(),
        "items": organizations
    }

@router.get("/stats")
def get_organization_stats(
    db: Session = Depends(get_db)
):
    """Get organization statistics"""
    from app.models.department import Department
    
    total_orgs = db.query(Organization).filter(Organization.is_active == True).count()
    total_depts = db.query(Department).filter(Department.is_active == True).count()
    total_users = db.query(User).filter(User.is_active == True).count()
    
    return {
        "total_organizations": total_orgs,
        "total_departments": total_depts,
        "total_users": total_users,
        "active_organizations": total_orgs
    }
