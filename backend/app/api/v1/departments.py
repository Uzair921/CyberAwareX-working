from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional, List
from app.database.database import get_db
from app.models.department import Department
from app.models.organization import Organization
from app.models.user import User
from app.schemas.department import DepartmentCreate, DepartmentResponse, DepartmentUpdate
import uuid
from datetime import datetime

router = APIRouter(prefix="/api/v1/departments", tags=["Departments"])

@router.get("/", response_model=List[DepartmentResponse])
def get_departments(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    search: Optional[str] = None,
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Department)
    
    if search:
        query = query.filter(
            or_(
                Department.name.ilike(f"%{search}%"),
                Department.code.ilike(f"%{search}%"),
                Department.manager_name.ilike(f"%{search}%")
            )
        )
    
    if organization_id:
        query = query.filter(Department.organization_id == organization_id)
    
    departments = query.offset(skip).limit(limit).all()
    
    # Update employee counts
    for dept in departments:
        dept.total_employees = db.query(User).filter(User.department_id == dept.id, User.is_active == True).count()
    
    # Enrich with organization names
    result = []
    for dept in departments:
        dept_dict = dept.__dict__.copy()
        org = db.query(Organization).filter(Organization.id == dept.organization_id).first()
        dept_dict['organization_name'] = org.name if org else None
        result.append(dept_dict)
    
    return result

@router.get("/{dept_id}", response_model=DepartmentResponse)
def get_department(dept_id: str, db: Session = Depends(get_db)):
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    
    dept.total_employees = db.query(User).filter(User.department_id == dept.id, User.is_active == True).count()
    
    result = dept.__dict__.copy()
    org = db.query(Organization).filter(Organization.id == dept.organization_id).first()
    result['organization_name'] = org.name if org else None
    return result

@router.post("/", response_model=DepartmentResponse)
def create_department(dept_data: DepartmentCreate, db: Session = Depends(get_db)):
    existing = db.query(Department).filter(
        Department.organization_id == dept_data.organization_id,
        Department.name == dept_data.name
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Department already exists")
    
    new_dept = Department(
        id=str(uuid.uuid4()),
        organization_id=dept_data.organization_id,
        name=dept_data.name,
        code=dept_data.code,
        description=dept_data.description,
        manager_user_id=dept_data.manager_user_id,
        manager_name=dept_data.manager_name,
        manager_email=dept_data.manager_email,
        contact_phone=dept_data.contact_phone,
        email=dept_data.email,
        is_active=True,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )
    
    db.add(new_dept)
    db.commit()
    db.refresh(new_dept)
    
    # Update organization department count
    org = db.query(Organization).filter(Organization.id == dept_data.organization_id).first()
    if org:
        org.total_departments = db.query(Department).filter(Department.organization_id == org.id, Department.is_active == True).count()
        db.commit()
    
    return new_dept

@router.put("/{dept_id}", response_model=DepartmentResponse)
def update_department(dept_id: str, dept_data: DepartmentUpdate, db: Session = Depends(get_db)):
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    
    for key, value in dept_data.dict(exclude_unset=True).items():
        setattr(dept, key, value)
    
    dept.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(dept)
    return dept

@router.delete("/{dept_id}")
def delete_department(dept_id: str, db: Session = Depends(get_db)):
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    
    dept.is_active = False
    db.commit()
    return {"message": "Department deleted successfully"}
