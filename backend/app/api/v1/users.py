from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional, List
from datetime import datetime
from app.database.database import get_db
from app.models.user import User
from app.models.organization import Organization
from app.models.department import Department
from app.models.branch import Branch
from app.schemas.user import UserCreate, UserResponse, UserUpdate
from app.utils.security import hash_password
from app.core.roles import USER
import logging
import csv
import io
import pandas as pd

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/users", tags=["Users"])

@router.get("/", response_model=List[UserResponse])
def get_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    search: Optional[str] = None,
    department_id: Optional[str] = None,
    branch_id: Optional[str] = None,
    organization_id: Optional[str] = None,
    role: Optional[str] = None,
    status: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    query = db.query(User)
    
    if search:
        query = query.filter(
            or_(
                User.full_name.ilike(f"%{search}%"),
                User.email.ilike(f"%{search}%"),
                User.username.ilike(f"%{search}%"),
                User.employee_id.ilike(f"%{search}%"),
                User.mobile_number.ilike(f"%{search}%")
            )
        )
    
    if department_id:
        query = query.filter(User.department_id == department_id)
    if branch_id:
        query = query.filter(User.branch_id == branch_id)
    if organization_id:
        query = query.filter(User.organization_id == organization_id)
    if role:
        query = query.filter(User.role == role)
    if status:
        query = query.filter(User.status == status)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    
    users = query.offset(skip).limit(limit).all()
    
    result = []
    for user in users:
        user_dict = {
            'id': user.id,
            'full_name': user.full_name,
            'username': user.username,
            'email': user.email,
            'employee_id': user.employee_id,
            'secondary_email': user.secondary_email,
            'mobile_number': user.mobile_number,
            'office_phone': user.office_phone,
            'phone_extension': user.phone_extension,
            'organization_id': user.organization_id,
            'department_id': user.department_id,
            'branch_id': user.branch_id,
            'designation': user.designation,
            'manager_id': user.manager_id,
            'joining_date': user.joining_date,
            'status': user.status,
            'location': user.location,
            'notes': user.notes,
            'tags': user.tags,
            'role': user.role,
            'is_active': user.is_active,
            'created_at': user.created_at
        }
        if user.organization_id:
            org = db.query(Organization).filter(Organization.id == user.organization_id).first()
            user_dict['organization_name'] = org.name if org else None
        if user.department_id:
            dept = db.query(Department).filter(Department.id == user.department_id).first()
            user_dict['department_name'] = dept.name if dept else None
        if user.branch_id:
            branch = db.query(Branch).filter(Branch.id == user.branch_id).first()
            user_dict['branch_name'] = branch.name if branch else None
        if user.manager_id:
            manager = db.query(User).filter(User.id == user.manager_id).first()
            user_dict['manager_name'] = manager.full_name if manager else None
        result.append(user_dict)
    
    return result

@router.get("/{user_id}", response_model=UserResponse)
def get_user(user_id: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    result = {
        'id': user.id,
        'full_name': user.full_name,
        'username': user.username,
        'email': user.email,
        'employee_id': user.employee_id,
        'secondary_email': user.secondary_email,
        'mobile_number': user.mobile_number,
        'office_phone': user.office_phone,
        'phone_extension': user.phone_extension,
        'organization_id': user.organization_id,
        'department_id': user.department_id,
        'branch_id': user.branch_id,
        'designation': user.designation,
        'manager_id': user.manager_id,
        'joining_date': user.joining_date,
        'status': user.status,
        'location': user.location,
        'notes': user.notes,
        'tags': user.tags,
        'role': user.role,
        'is_active': user.is_active,
        'created_at': user.created_at
    }
    if user.organization_id:
        org = db.query(Organization).filter(Organization.id == user.organization_id).first()
        result['organization_name'] = org.name if org else None
    if user.department_id:
        dept = db.query(Department).filter(Department.id == user.department_id).first()
        result['department_name'] = dept.name if dept else None
    if user.branch_id:
        branch = db.query(Branch).filter(Branch.id == user.branch_id).first()
        result['branch_name'] = branch.name if branch else None
    if user.manager_id:
        manager = db.query(User).filter(User.id == user.manager_id).first()
        result['manager_name'] = manager.full_name if manager else None
    
    return result

@router.post("/", response_model=UserResponse)
def create_user(user_data: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(
        or_(
            User.email == user_data.email,
            User.username == user_data.username
        )
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="User with this email or username already exists")
    
    username = user_data.username or user_data.email.split('@')[0]
    
    new_user = User(
        full_name=user_data.full_name,
        username=username,
        email=user_data.email,
        employee_id=user_data.employee_id,
        secondary_email=user_data.secondary_email,
        mobile_number=user_data.mobile_number,
        office_phone=user_data.office_phone,
        phone_extension=user_data.phone_extension,
        organization_id=user_data.organization_id,
        branch_id=user_data.branch_id,
        department_id=user_data.department_id,
        designation=user_data.designation,
        manager_id=user_data.manager_id,
        joining_date=user_data.joining_date,
        status=user_data.status,
        location=user_data.location,
        notes=user_data.notes,
        tags=user_data.tags,
        role=user_data.role or USER,
        is_active=user_data.is_active,
        hashed_password=hash_password(user_data.password or "Welcome@123")
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return new_user

@router.put("/{user_id}", response_model=UserResponse)
def update_user(user_id: str, user_data: UserUpdate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    for key, value in user_data.dict(exclude_unset=True).items():
        setattr(user, key, value)
    
    db.commit()
    db.refresh(user)
    return user

@router.delete("/{user_id}")
def delete_user(user_id: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.is_active = False
    db.commit()
    return {"message": "User deactivated successfully"}

@router.patch("/{user_id}/activate")
def activate_user(user_id: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.is_active = True
    db.commit()
    return {"message": "User activated successfully"}

@router.post("/bulk-import")
async def bulk_import_users(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """Bulk import users from CSV file"""
    logger.info(f"=== BULK IMPORT STARTED ===")
    logger.info(f"Filename: {file.filename}")
    
    content = await file.read()
    
    try:
        text = content.decode('utf-8')
        logger.info(f"File decoded successfully")
    except Exception as e:
        logger.error(f"Decode error: {e}")
        raise HTTPException(status_code=400, detail=f"File decode error: {e}")
    
    # Parse CSV
    try:
        csv_reader = csv.DictReader(io.StringIO(text))
        headers = csv_reader.fieldnames
        logger.info(f"CSV Headers: {headers}")
        
        data = list(csv_reader)
        logger.info(f"Rows found: {len(data)}")
        
    except Exception as e:
        logger.error(f"CSV parse error: {e}")
        raise HTTPException(status_code=400, detail=f"CSV parse error: {e}")
    
    if not data:
        raise HTTPException(status_code=400, detail="No data found")
    
    success_count = 0
    failed_rows = []
    
    # Create column mapping
    col_map = {
        'full_name': ['Full Name', 'full_name', 'name', 'employee_name'],
        'username': ['Username', 'username', 'user_name'],
        'email': ['Primary Email', 'email', 'Email', 'primary_email'],
        'secondary_email': ['Secondary Email', 'secondary_email', 'alt_email'],
        'employee_id': ['Employee ID', 'employee_id', 'empid', 'employeeid'],
        'designation': ['Designation', 'designation', 'job_title', 'position'],
        'mobile_number': ['Mobile Number', 'mobile_number', 'mobile', 'phone'],
        'office_phone': ['Office Phone', 'office_phone', 'work_phone'],
        'phone_extension': ['Phone Extension', 'phone_extension', 'extension'],
        'organization': ['Organization', 'organization', 'org_name', 'company'],
        'department': ['Department', 'department', 'dept_name'],
        'branch': ['Branch', 'branch', 'branch_name'],
        'manager': ['Reporting Manager', 'manager', 'reporting_manager'],
        'joining_date': ['Joining Date', 'joining_date', 'join_date'],
        'status': ['Status', 'status'],
        'location': ['Location', 'location'],
        'tags': ['Tags', 'tags'],
        'role': ['Role', 'role'],
        'notes': ['Notes', 'notes']
    }
    
    # Get the actual column names from headers
    actual_cols = {}
    for target, possible_names in col_map.items():
        for header in headers:
            if header in possible_names:
                actual_cols[target] = header
                break
    
    logger.info(f"Column mapping: {actual_cols}")
    
    for idx, row in enumerate(data):
        try:
            full_name = row.get(actual_cols.get('full_name', ''), '').strip()
            email = row.get(actual_cols.get('email', ''), '').strip()
            
            if not full_name or not email:
                failed_rows.append({"row": idx + 2, "reason": f"Missing name or email. Name: {full_name}, Email: {email}"})
                continue
            
            # Find organization
            org_name = row.get(actual_cols.get('organization', ''), '').strip()
            org = None
            if org_name:
                org = db.query(Organization).filter(Organization.name == org_name).first()
                if not org:
                    # Create organization if not exists
                    org = Organization(name=org_name, is_active=True)
                    db.add(org)
                    db.commit()
                    logger.info(f"Created new organization: {org_name}")
            
            # Find department
            dept_name = row.get(actual_cols.get('department', ''), '').strip()
            dept = None
            if dept_name and org:
                dept = db.query(Department).filter(
                    Department.name == dept_name,
                    Department.organization_id == org.id
                ).first()
                if not dept:
                    # Create department if not exists
                    dept = Department(name=dept_name, organization_id=org.id, is_active=True)
                    db.add(dept)
                    db.commit()
                    logger.info(f"Created new department: {dept_name} for org: {org_name}")
            
            # Check if user exists
            existing = db.query(User).filter(User.email == email).first()
            
            username = row.get(actual_cols.get('username', ''), '').strip() or email.split('@')[0]
            
            if existing:
                logger.info(f"User exists, updating: {email}")
                existing.full_name = full_name
                existing.username = username
                if org:
                    existing.organization_id = org.id
                if dept:
                    existing.department_id = dept.id
                db.commit()
                success_count += 1
            else:
                logger.info(f"Creating new user: {email}")
                new_user = User(
                    full_name=full_name,
                    username=username,
                    email=email,
                    employee_id=row.get(actual_cols.get('employee_id', ''), '').strip() or None,
                    secondary_email=row.get(actual_cols.get('secondary_email', ''), '').strip() or None,
                    mobile_number=row.get(actual_cols.get('mobile_number', ''), '').strip() or None,
                    office_phone=row.get(actual_cols.get('office_phone', ''), '').strip() or None,
                    phone_extension=row.get(actual_cols.get('phone_extension', ''), '').strip() or None,
                    organization_id=org.id if org else None,
                    department_id=dept.id if dept else None,
                    designation=row.get(actual_cols.get('designation', ''), '').strip() or None,
                    status='active',
                    role='user',
                    is_active=True,
                    hashed_password=hash_password("Welcome@123")
                )
                db.add(new_user)
                db.commit()
                success_count += 1
                logger.info(f"User created: {email}")
                
        except Exception as e:
            logger.error(f"Error processing row {idx + 2}: {e}")
            failed_rows.append({"row": idx + 2, "reason": str(e)})
    
    logger.info(f"Import completed: {success_count} success, {len(failed_rows)} failed")
    
    return {
        "message": "Import completed",
        "total": len(data),
        "success": success_count,
        "failed": len(failed_rows),
        "errors": failed_rows[:10]
    }
