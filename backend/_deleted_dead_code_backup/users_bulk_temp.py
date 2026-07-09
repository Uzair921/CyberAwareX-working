from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.models.user import User
from app.models.organization import Organization
from app.models.department import Department
from app.utils.security import hash_password
import csv
import io
import logging

logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/users", tags=["Users"])

@router.post("/bulk-import")
async def bulk_import_users(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    logger.info(f"=== BULK IMPORT STARTED ===")
    logger.info(f"Filename: {file.filename}")
    
    content = await file.read()
    logger.info(f"File size: {len(content)} bytes")
    
    # Try to decode
    try:
        text = content.decode('utf-8')
        logger.info(f"Decoded content length: {len(text)}")
        logger.info(f"First 500 chars: {text[:500]}")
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
        
        if data:
            logger.info(f"First row sample: {data[0]}")
    except Exception as e:
        logger.error(f"CSV parse error: {e}")
        raise HTTPException(status_code=400, detail=f"CSV parse error: {e}")
    
    if not data:
        raise HTTPException(status_code=400, detail="No data found")
    
    success_count = 0
    failed_rows = []
    
    for idx, row in enumerate(data):
        try:
            logger.info(f"Processing row {idx + 2}: {row.get('Full Name', '')} - {row.get('Primary Email', '')}")
            
            full_name = row.get('Full Name', '').strip()
            email = row.get('Primary Email', '').strip()
            
            if not full_name or not email:
                logger.warning(f"Row {idx + 2}: Missing name or email")
                failed_rows.append({"row": idx + 2, "reason": "Missing full_name or email"})
                continue
            
            # Find organization
            org_name = row.get('Organization', '').strip()
            org = None
            if org_name:
                org = db.query(Organization).filter(Organization.name == org_name).first()
                if org:
                    logger.info(f"Found organization: {org.name} (ID: {org.id})")
                else:
                    logger.warning(f"Organization not found: {org_name}")
            
            # Find department
            dept_name = row.get('Department', '').strip()
            dept = None
            if dept_name and org:
                dept = db.query(Department).filter(
                    Department.name == dept_name,
                    Department.organization_id == org.id
                ).first()
                if dept:
                    logger.info(f"Found department: {dept.name} (ID: {dept.id})")
                else:
                    logger.warning(f"Department not found: {dept_name}")
            
            # Check if user exists
            existing = db.query(User).filter(User.email == email).first()
            
            username = row.get('Username', '').strip() or email.split('@')[0]
            
            if existing:
                logger.info(f"User already exists: {email}, updating...")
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
                    employee_id=row.get('Employee ID', '').strip() or None,
                    secondary_email=row.get('Secondary Email', '').strip() or None,
                    mobile_number=row.get('Mobile Number', '').strip() or None,
                    office_phone=row.get('Office Phone', '').strip() or None,
                    phone_extension=row.get('Phone Extension', '').strip() or None,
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
                logger.info(f"User created: {email}")
                
        except Exception as e:
            logger.error(f"Error processing row {idx + 2}: {e}")
            failed_rows.append({"row": idx + 2, "reason": str(e)})
    
    logger.info(f"=== BULK IMPORT COMPLETED: {success_count} success, {len(failed_rows)} failed ===")
    
    return {
        "message": "Import completed",
        "total": len(data),
        "success": success_count,
        "failed": len(failed_rows),
        "errors": failed_rows[:10]
    }
