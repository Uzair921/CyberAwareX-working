from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.database import get_db
from app.models.department import Department
from app.models.organization import Organization
from app.models.user import User
from app.utils.security import get_current_active_user
from app.core.roles import SUPER_ADMIN, ORG_ADMIN
from app.utils.feature_access import require_feature_access
import uuid

router = APIRouter(prefix="/api/v1/departments", tags=["Departments"])

@router.get("/")
def get_departments(
    organization_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all departments with enriched data. Optionally filter by organization_id."""
    if current_user.role == SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin cannot access department data. Use the org_admin account for this organization.")
    query = db.query(Department)
    if current_user.role == ORG_ADMIN and current_user.organization_id:
        query = query.filter(Department.organization_id == current_user.organization_id)
    else:
        return []
    departments = query.all()

    result = []
    for dept in departments:
        org_name = None
        if dept.organization_id:
            org = db.query(Organization).filter(Organization.id == dept.organization_id).first()
            org_name = org.name if org else None
        
        emp_count = db.query(User).filter(User.department_id == dept.id, User.is_active == True).count()
        
        result.append({
            "id": dept.id,
            "name": dept.name,
            "code": dept.code,
            "description": dept.description,
            "organization_id": dept.organization_id,
            "organization_name": org_name,
            "manager_user_id": dept.manager_user_id,
            "manager_name": dept.manager_name,
            "manager_email": dept.manager_email,
            "contact_phone": dept.contact_phone,
            "email": dept.email,
            "is_active": dept.is_active,
            "total_employees": emp_count,
            "created_at": dept.created_at
        })
    
    return result

@router.get("/stats")
def get_department_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get department statistics for the current org_admin's organization"""
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can view department stats")
    total_depts = db.query(Department).filter(Department.organization_id == current_user.organization_id).count()
    active_depts = db.query(Department).filter(Department.organization_id == current_user.organization_id, Department.is_active == True).count()
    return {
        "total_departments": total_depts,
        "active_departments": active_depts
    }

@router.post("/")
def create_department(
    dept_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    _feature_check: User = Depends(require_feature_access("departments", "edit"))
):
    """Create a new department"""
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can create departments")
    new_dept = Department(
        id=str(uuid.uuid4()),
        organization_id=current_user.organization_id,
        name=dept_data.get("name"),
        code=dept_data.get("code", ""),
        description=dept_data.get("description", ""),
        manager_user_id=dept_data.get("manager_user_id"),
        manager_name=dept_data.get("manager_name", ""),
        manager_email=dept_data.get("manager_email", ""),
        contact_phone=dept_data.get("contact_phone", ""),
        email=dept_data.get("email", ""),
        is_active=True
    )
    db.add(new_dept)
    db.commit()
    db.refresh(new_dept)
    return new_dept

@router.put("/{dept_id}")
def update_department(
    dept_id: str,
    dept_data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    _feature_check: User = Depends(require_feature_access("departments", "edit"))
):
    """Update a department"""
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")

    if current_user.role == SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin cannot access department data")
    if current_user.role == ORG_ADMIN and dept.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    for key, value in dept_data.items():
        if hasattr(dept, key) and key not in ['id', 'created_at', 'updated_at']:
            setattr(dept, key, value)

    db.commit()
    db.refresh(dept)
    return dept

@router.delete("/{dept_id}")
def delete_department(
    dept_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    _feature_check: User = Depends(require_feature_access("departments", "edit"))
):
    """Delete a department"""
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")

    if current_user.role == SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin cannot access department data")
    if current_user.role == ORG_ADMIN and dept.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    db.delete(dept)
    db.commit()
    return {"message": "Department deleted"}

@router.get("/{dept_id}")
def get_department(
    dept_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a single department with enriched data"""
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")

    if current_user.role == SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin cannot access department data")
    if current_user.role == ORG_ADMIN and dept.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    org_name = None
    if dept.organization_id:
        org = db.query(Organization).filter(Organization.id == dept.organization_id).first()
        org_name = org.name if org else None
    
    emp_count = db.query(User).filter(User.department_id == dept.id, User.is_active == True).count()

    return {
        "id": dept.id,
        "name": dept.name,
        "code": dept.code,
        "description": dept.description,
        "organization_id": dept.organization_id,
        "organization_name": org_name,
        "manager_user_id": dept.manager_user_id,
        "manager_name": dept.manager_name,
        "manager_email": dept.manager_email,
        "contact_phone": dept.contact_phone,
        "email": dept.email,
        "is_active": dept.is_active,
        "total_employees": emp_count,
        "created_at": dept.created_at
    }
