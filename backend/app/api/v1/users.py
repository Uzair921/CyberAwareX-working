from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session, joinedload
from typing import Optional, List
from datetime import datetime
import uuid
import csv
import io
from app.database.database import get_db
from app.models.user import User
from app.models.organization import Organization
from app.models.department import Department
from app.models.branch import Branch
from app.utils.security import get_current_active_user, hash_password
from app.schemas.user import UserCreate, UserUpdate, UserResponse
from app.core.roles import SUPER_ADMIN, ORG_ADMIN
from app.utils.feature_access import require_feature_access
from app.models.import_staging import ImportSession, ImportStagingRow
from app.schemas.import_preview import PreviewResponse, PreviewRow, CommitRequest

router = APIRouter(prefix="/api/v1/users", tags=["Users"])

def _enrich_user(user: User, db: Session) -> dict:
    """Convert a raw User SQLAlchemy object into the enriched dict shape expected by UserResponse."""
    org_name = None
    dept_name = None
    branch_name = None
    manager_name = None
    if user.organization_id:
        org = db.query(Organization).filter(Organization.id == user.organization_id).first()
        org_name = org.name if org else None
    if user.department_id:
        dept = db.query(Department).filter(Department.id == user.department_id).first()
        dept_name = dept.name if dept else None
    if user.branch_id:
        branch = db.query(Branch).filter(Branch.id == user.branch_id).first()
        branch_name = branch.name if branch else None
    if user.manager_id:
        manager = db.query(User).filter(User.id == user.manager_id).first()
        manager_name = manager.full_name if manager else None
    return {
        "id": user.id,
        "full_name": user.full_name,
        "username": user.username,
        "email": user.email,
        "employee_id": user.employee_id,
        "secondary_email": user.secondary_email,
        "mobile_number": user.mobile_number,
        "office_phone": user.office_phone,
        "phone_extension": user.phone_extension,
        "organization_id": user.organization_id,
        "organization_name": org_name,
        "department_id": user.department_id,
        "department_name": dept_name,
        "branch_id": user.branch_id,
        "branch_name": branch_name,
        "designation": user.designation,
        "manager_id": user.manager_id,
        "manager_name": manager_name,
        "joining_date": user.joining_date,
        "status": user.status,
        "location": user.location,
        "notes": user.notes,
        "tags": user.tags,
        "role": user.role,
        "is_active": user.is_active,
        "created_at": user.created_at
    }

@router.get("/")
def get_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    search: Optional[str] = None,
    organization_id: Optional[str] = None,
    department_id: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all users with enriched data (org_admin only, scoped to own organization)"""
    if current_user.role == SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin cannot access user data. Use the org_admin account for this organization.")

    query = db.query(User)
    if current_user.role == ORG_ADMIN and current_user.organization_id:
        query = query.filter(User.organization_id == current_user.organization_id)
    else:
        return []

    if search:
        query = query.filter(
            (User.full_name.ilike(f"%{search}%")) |
            (User.email.ilike(f"%{search}%")) |
            (User.username.ilike(f"%{search}%")) |
            (User.employee_id.ilike(f"%{search}%"))
        )
    
    if organization_id:
        query = query.filter(User.organization_id == organization_id)
    if department_id:
        query = query.filter(User.department_id == department_id)
    if role:
        query = query.filter(User.role == role)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)

    users = query.offset(skip).limit(limit).all()
    
    result = []
    for user in users:
        org_name = None
        dept_name = None
        branch_name = None
        manager_name = None
        
        if user.organization_id:
            org = db.query(Organization).filter(Organization.id == user.organization_id).first()
            org_name = org.name if org else None
        if user.department_id:
            dept = db.query(Department).filter(Department.id == user.department_id).first()
            dept_name = dept.name if dept else None
        if user.branch_id:
            branch = db.query(Branch).filter(Branch.id == user.branch_id).first()
            branch_name = branch.name if branch else None
        if user.manager_id:
            manager = db.query(User).filter(User.id == user.manager_id).first()
            manager_name = manager.full_name if manager else None

        result.append({
            "id": user.id,
            "full_name": user.full_name,
            "username": user.username,
            "email": user.email,
            "employee_id": user.employee_id,
            "secondary_email": user.secondary_email,
            "mobile_number": user.mobile_number,
            "office_phone": user.office_phone,
            "phone_extension": user.phone_extension,
            "organization_id": user.organization_id,
            "organization_name": org_name,
            "department_id": user.department_id,
            "department_name": dept_name,
            "branch_id": user.branch_id,
            "branch_name": branch_name,
            "designation": user.designation,
            "manager_id": user.manager_id,
            "manager_name": manager_name,
            "joining_date": user.joining_date,
            "status": user.status,
            "location": user.location,
            "notes": user.notes,
            "tags": user.tags,
            "role": user.role,
            "is_active": user.is_active,
            "created_at": user.created_at
        })
    
    return result

@router.get("/me", response_model=UserResponse)
def get_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get the current logged-in user's own profile. Available to all authenticated users regardless of role."""
    return _enrich_user(current_user, db)

@router.get("/stats")
def get_user_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get user statistics for the current org_admin'''s organization"""
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can view user stats")

    org_filter = User.organization_id == current_user.organization_id
    total_users = db.query(User).filter(org_filter).count()
    active_users = db.query(User).filter(org_filter, User.is_active == True).count()
    org_admins = db.query(User).filter(org_filter, User.role == ORG_ADMIN).count()

    return {
        "total_users": total_users,
        "active_users": active_users,
        "total_org_admins": org_admins
    }

@router.post("/", response_model=UserResponse)
def create_user(
    user_data: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    _feature_check: User = Depends(require_feature_access("users", "edit"))
):
    """Create a new user (org_admin only, scoped to own organization)"""
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can create users")

    org_id = current_user.organization_id

    if org_id:
        org = db.query(Organization).filter(Organization.id == org_id).first()
        if not org:
            raise HTTPException(status_code=404, detail="Organization not found")

    # Check if user exists
    existing = db.query(User).filter(User.email == user_data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="User with this email already exists")

    password = user_data.password or 'changeme123'
    hashed = hash_password(password)

    new_user = User(
        id=str(uuid.uuid4()),
        username=user_data.username or user_data.email.split('@')[0],
        email=user_data.email,
        full_name=user_data.full_name,
        hashed_password=hashed,
        role=user_data.role or 'user',
        organization_id=org_id,
        department_id=user_data.department_id,
        branch_id=user_data.branch_id,
        designation=user_data.designation,
        manager_id=user_data.manager_id,
        joining_date=user_data.joining_date,
        status=user_data.status or 'active',
        location=user_data.location,
        notes=user_data.notes,
        tags=user_data.tags,
        is_active=True,
        employee_id=user_data.employee_id,
        mobile_number=user_data.mobile_number,
        office_phone=user_data.office_phone,
        phone_extension=user_data.phone_extension,
        secondary_email=user_data.secondary_email
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return _enrich_user(new_user, db)

@router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: str,
    user_data: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    _feature_check: User = Depends(require_feature_access("users", "edit"))
):
    """Update a user (org_admin only, scoped to own organization)"""
    if current_user.role == SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin cannot access user data")
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can update users")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    # Update only allowed fields
    allowed_fields = [
        'full_name', 'email', 'mobile_number', 'office_phone', 'phone_extension',
        'designation', 'department_id', 'branch_id', 'manager_id', 'joining_date',
        'status', 'location', 'notes', 'tags', 'employee_id', 'secondary_email',
        'is_active'
    ]
    update_data = user_data.model_dump(exclude_unset=True)
    for key in allowed_fields:
        if key in update_data:
            setattr(user, key, update_data[key])
    if 'role' in update_data:
        if user.id == current_user.id:
            raise HTTPException(status_code=400, detail="You cannot change your own role")
        if update_data['role'] not in [ORG_ADMIN, 'user']:
            raise HTTPException(status_code=400, detail="org_admin can only assign the 'user' or 'org_admin' role")
        user.role = update_data['role']

    db.commit()
    db.refresh(user)
    return _enrich_user(user, db)

@router.delete("/{user_id}")
def delete_user(
    user_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    _feature_check: User = Depends(require_feature_access("users", "edit"))
):
    """Delete a user (org_admin only, scoped to own organization)"""
    if current_user.role == SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin cannot access user data")
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can delete users")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")

    db.delete(user)
    db.commit()
    return {"message": "User deleted"}

@router.get("/{user_id}")
def get_user(
    user_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a single user with enriched data (org_admin only, scoped to own organization)"""
    if current_user.role == SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin cannot access user data")
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can view user details")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    org_name = None
    dept_name = None
    branch_name = None
    manager_name = None
    
    if user.organization_id:
        org = db.query(Organization).filter(Organization.id == user.organization_id).first()
        org_name = org.name if org else None
    if user.department_id:
        dept = db.query(Department).filter(Department.id == user.department_id).first()
        dept_name = dept.name if dept else None
    if user.branch_id:
        branch = db.query(Branch).filter(Branch.id == user.branch_id).first()
        branch_name = branch.name if branch else None
    if user.manager_id:
        manager = db.query(User).filter(User.id == user.manager_id).first()
        manager_name = manager.full_name if manager else None

    return {
        "id": user.id,
        "full_name": user.full_name,
        "username": user.username,
        "email": user.email,
        "employee_id": user.employee_id,
        "secondary_email": user.secondary_email,
        "mobile_number": user.mobile_number,
        "office_phone": user.office_phone,
        "phone_extension": user.phone_extension,
        "organization_id": user.organization_id,
        "organization_name": org_name,
        "department_id": user.department_id,
        "department_name": dept_name,
        "branch_id": user.branch_id,
        "branch_name": branch_name,
        "designation": user.designation,
        "manager_id": user.manager_id,
        "manager_name": manager_name,
        "joining_date": user.joining_date,
        "status": user.status,
        "location": user.location,
        "notes": user.notes,
        "tags": user.tags,
        "role": user.role,
        "is_active": user.is_active,
        "created_at": user.created_at
    }

@router.post("/bulk-import")
async def bulk_import_users(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Bulk import users from CSV (org_admin only, all imported users scoped to own organization)"""
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can bulk import users")

    content = await file.read()
    text = content.decode('utf-8')
    
    csv_reader = csv.DictReader(io.StringIO(text))
    data = list(csv_reader)
    
    if not data:
        raise HTTPException(status_code=400, detail="No data found")
    
    success_count = 0
    failed_rows = []
    
    for idx, row in enumerate(data):
        try:
            full_name = row.get('Full Name', '').strip()
            email = row.get('Primary Email', '').strip()
            
            if not full_name or not email:
                failed_rows.append({"row": idx + 2, "reason": "Missing name or email"})
                continue
            
            # Organization is always the current org_admin's own organization (cannot be overridden by CSV)
            org = db.query(Organization).filter(Organization.id == current_user.organization_id).first()

            # Find or create department within the current organization only
            dept_name = row.get('Department', '').strip()
            dept = None
            if dept_name and org:
                dept = db.query(Department).filter(
                    Department.name == dept_name,
                    Department.organization_id == org.id
                ).first()
                if not dept:
                    dept = Department(name=dept_name, organization_id=org.id, is_active=True)
                    db.add(dept)
                    db.commit()
            
            # Check if user exists
            existing = db.query(User).filter(User.email == email).first()
            
            username = row.get('Username', '').strip() or email.split('@')[0]
            
            if existing:
                existing.full_name = full_name
                existing.username = username
                if org:
                    existing.organization_id = org.id
                if dept:
                    existing.department_id = dept.id
                db.commit()
                success_count += 1
            else:
                new_user = User(
                    id=str(uuid.uuid4()),
                    full_name=full_name,
                    username=username,
                    email=email,
                    employee_id=row.get('Employee ID', '').strip() or None,
                    mobile_number=row.get('Mobile Number', '').strip() or None,
                    organization_id=org.id if org else None,
                    department_id=dept.id if dept else None,
                    designation=row.get('Designation', '').strip() or None,
                    status='active',
                    role='user',
                    is_active=True,
                    hashed_password=hash_password("Welcome@123")
                )
                db.add(new_user)
                db.commit()
                success_count += 1
                
        except Exception as e:
            failed_rows.append({"row": idx + 2, "reason": str(e)})
    
    return {
        "message": "Import completed",
        "total": len(data),
        "success": success_count,
        "failed": len(failed_rows),
        "errors": failed_rows[:10]
    }


@router.post("/bulk-import/preview", response_model=PreviewResponse)
async def preview_bulk_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Parse a CSV file and stage it for review (does NOT save any users yet). Org_admin only."""
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can bulk import users")

    content = await file.read()
    text = content.decode('utf-8')
    csv_reader = csv.DictReader(io.StringIO(text))
    data = list(csv_reader)
    if not data:
        raise HTTPException(status_code=400, detail="No data found in file")

    session = ImportSession(
        id=str(uuid.uuid4()),
        organization_id=current_user.organization_id,
        created_by=current_user.id,
        status="pending",
    )
    db.add(session)
    db.commit()

    unmatched_departments = set()
    valid_count = 0
    error_count = 0
    preview_rows = []

    for idx, row in enumerate(data):
        full_name = (row.get('Full Name') or '').strip()
        email = (row.get('Primary Email') or '').strip()
        username = (row.get('Username') or '').strip() or (email.split('@')[0] if email else '')
        dept_name = (row.get('Department') or '').strip()

        error = None
        if not full_name or not email:
            error = "Missing name or email"
            error_count += 1
        else:
            valid_count += 1

        dept_id = None
        dept_status = "none"
        if dept_name:
            dept = db.query(Department).filter(
                Department.name == dept_name,
                Department.organization_id == current_user.organization_id
            ).first()
            if dept:
                dept_id = dept.id
                dept_status = "matched"
            else:
                dept_status = "unmatched"
                unmatched_departments.add(dept_name)

        is_existing = bool(email and db.query(User).filter(User.email == email).first())

        staging_row = ImportStagingRow(
            id=str(uuid.uuid4()),
            session_id=session.id,
            row_number=idx + 2,
            full_name=full_name,
            email=email,
            username=username,
            department_name=dept_name or None,
            department_id=dept_id,
            department_status=dept_status,
            is_existing_user=is_existing,
            error=error,
        )
        db.add(staging_row)
        preview_rows.append(PreviewRow(
            row_number=idx + 2,
            full_name=full_name,
            email=email,
            username=username,
            department_name=dept_name or None,
            department_id=dept_id,
            department_status=dept_status,
            is_existing_user=is_existing,
            error=error,
        ))

    db.commit()

    return PreviewResponse(
        session_id=session.id,
        total_rows=len(data),
        valid_rows=valid_count,
        error_rows=error_count,
        unmatched_departments=sorted(unmatched_departments),
        rows=preview_rows,
    )


@router.post("/bulk-import/commit")
async def commit_bulk_import(
    commit_data: CommitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Finalize a previously previewed import session, actually creating/updating users."""
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can bulk import users")

    session = db.query(ImportSession).filter(
        ImportSession.id == commit_data.session_id,
        ImportSession.organization_id == current_user.organization_id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Import session not found")
    if session.status != "pending":
        raise HTTPException(status_code=400, detail="This import session has already been processed")

    overrides_by_row = {o.row_number: o for o in commit_data.overrides}
    staging_rows = db.query(ImportStagingRow).filter(ImportStagingRow.session_id == session.id).all()

    success_count = 0
    skipped_count = 0
    failed_rows = []

    for row in staging_rows:
        override = overrides_by_row.get(row.row_number)
        if override and override.skip:
            skipped_count += 1
            continue
        if row.error:
            failed_rows.append({"row": row.row_number, "reason": row.error})
            continue

        dept_id = row.department_id
        dept_name = row.department_name

        if override and override.department_id:
            dept_id = override.department_id
        elif override and override.department_name:
            dept_name = override.department_name
            dept_id = None

        if not dept_id and dept_name:
            existing_dept = db.query(Department).filter(
                Department.name == dept_name,
                Department.organization_id == current_user.organization_id
            ).first()
            if existing_dept:
                dept_id = existing_dept.id
            elif commit_data.default_behavior == "auto_create":
                new_dept = Department(
                    id=str(uuid.uuid4()),
                    name=dept_name,
                    organization_id=current_user.organization_id,
                    is_active=True
                )
                db.add(new_dept)
                db.commit()
                dept_id = new_dept.id

        existing_user = db.query(User).filter(User.email == row.email).first()
        if existing_user:
            existing_user.full_name = row.full_name
            existing_user.username = row.username
            existing_user.organization_id = current_user.organization_id
            if dept_id:
                existing_user.department_id = dept_id
            db.commit()
            success_count += 1
        else:
            new_user = User(
                id=str(uuid.uuid4()),
                full_name=row.full_name,
                username=row.username,
                email=row.email,
                hashed_password=hash_password("Welcome@123"),
                role="user",
                organization_id=current_user.organization_id,
                department_id=dept_id,
                is_active=True
            )
            db.add(new_user)
            db.commit()
            success_count += 1

    session.status = "committed"
    db.commit()

    return {
        "message": f"Import completed: {success_count} users processed, {skipped_count} skipped, {len(failed_rows)} failed",
        "success_count": success_count,
        "skipped_count": skipped_count,
        "failed_rows": failed_rows,
    }
