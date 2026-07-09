# app/api/v1/dashboard.py
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from app.database.database import get_db
from app.models.user import User
from app.models.organization import Organization
from app.models.department import Department
from app.utils.dependencies import get_current_user
from app.services.ai_insights_service import AIInsightsService
from app.services.bulk_upload_service import BulkUploadService
from fastapi import UploadFile, File

router = APIRouter(prefix="/api/v1/dashboard", tags=["Dashboard"])

@router.get("/organizations")
def list_organizations(
    search: Optional[str] = None,
    sector: Optional[str] = None,
    country: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all organizations with filters"""
    
    query = db.query(Organization).filter(Organization.is_active == True)
    
    if search:
        query = query.filter(Organization.name.contains(search))
    if sector:
        query = query.filter(Organization.sector_category == sector)
    if country:
        query = query.filter(Organization.country == country)
    
    organizations = query.all()
    
    # Update counts
    for org in organizations:
        org.total_users = db.query(User).filter(User.organization_id == org.id).count()
        org.total_departments = db.query(Department).filter(Department.organization_id == org.id).count()
    
    return organizations

@router.get("/organizations/{org_id}")
def get_organization_detail(
    org_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get detailed organization view with AI insights"""
    
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        return {"error": "Organization not found"}
    
    departments = db.query(Department).filter(Department.organization_id == org_id).all()
    users = db.query(User).filter(User.organization_id == org_id).all()
    
    # Get AI insights
    insights = await AIInsightsService.generate_organization_overview(org_id, db)
    
    return {
        "organization": org,
        "departments": departments,
        "users": users[:10],  # First 10 users for preview
        "total_users": len(users),
        "total_departments": len(departments),
        "ai_insights": insights
    }

@router.get("/organizations/{org_id}/departments")
def list_organization_departments(
    org_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all departments in an organization"""
    
    departments = db.query(Department).filter(Department.organization_id == org_id).all()
    
    result = []
    for dept in departments:
        user_count = db.query(User).filter(User.department_id == dept.id).count()
        result.append({
            "id": dept.id,
            "name": dept.name,
            "user_count": user_count,
            "manager_id": dept.manager_id
        })
    
    return result

@router.get("/organizations/{org_id}/users")
def list_organization_users(
    org_id: str,
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    department_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List users in an organization with search and filters"""
    
    query = db.query(User).filter(User.organization_id == org_id)
    
    if search:
        query = query.filter(
            (User.full_name.contains(search)) |
            (User.email.contains(search)) |
            (User.employee_id.contains(search))
        )
    if department_id:
        query = query.filter(User.department_id == department_id)
    
    total = query.count()
    users = query.offset(skip).limit(limit).all()
    
    return {
        "total": total,
        "users": users,
        "skip": skip,
        "limit": limit
    }

@router.post("/organizations/{org_id}/users/bulk-upload")
async def bulk_upload_users(
    org_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Bulk upload users via CSV, Excel, or PDF"""
    
    content = await file.read()
    file_type = file.filename.split('.')[-1].lower()
    
    result = await BulkUploadService.process_user_upload(
        content, file_type, org_id, db
    )
    
    return result

@router.get("/search")
def global_search(
    query: str = Query(..., min_length=1),
    type: Optional[str] = None,  # organization, department, user
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Global search across organizations, departments, and users"""
    
    results = {}
    
    if not type or type == "organization":
        orgs = db.query(Organization).filter(
            Organization.name.contains(query)
        ).limit(10).all()
        results["organizations"] = orgs
    
    if not type or type == "department":
        depts = db.query(Department).filter(
            Department.name.contains(query)
        ).limit(10).all()
        results["departments"] = depts
    
    if not type or type == "user":
        users = db.query(User).filter(
            (User.full_name.contains(query)) |
            (User.email.contains(query)) |
            (User.employee_id.contains(query))
        ).limit(10).all()
        results["users"] = users
    
    return results
