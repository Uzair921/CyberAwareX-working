# app/services/bulk_upload_service.py
import pandas as pd
from io import BytesIO
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.department import Department
from app.utils.security import hash_password
import uuid
from datetime import datetime

class BulkUploadService:
    
    @staticmethod
    async def process_user_upload(file_content: bytes, file_type: str, organization_id: str, db: Session):
        """Process bulk user upload from CSV, Excel, or PDF"""
        
        if file_type in ['csv', 'xlsx', 'xls']:
            return await BulkUploadService._process_excel_csv(file_content, file_type, organization_id, db)
        elif file_type == 'pdf':
            return await BulkUploadService._process_pdf(file_content, organization_id, db)
        else:
            raise ValueError(f"Unsupported file type: {file_type}")
    
    @staticmethod
    async def _process_excel_csv(file_content: bytes, file_type: str, organization_id: str, db: Session):
        """Process Excel or CSV files"""
        
        if file_type == 'csv':
            df = pd.read_csv(BytesIO(file_content))
        else:
            df = pd.read_excel(BytesIO(file_content))
        
        results = {
            "total_rows": len(df),
            "successful": 0,
            "failed": 0,
            "errors": []
        }
        
        for index, row in df.iterrows():
            try:
                # Map columns to user model
                user_data = {
                    "full_name": row.get('full_name') or row.get('name'),
                    "email": row.get('email'),
                    "username": row.get('username') or row.get('email'),
                    "employee_id": row.get('employee_id'),
                    "designation": row.get('designation'),
                    "phone_number": row.get('phone_number'),
                    "department": row.get('department'),
                }
                
                # Find or create department
                department = db.query(Department).filter(
                    Department.name == user_data['department'],
                    Department.organization_id == organization_id
                ).first()
                
                if not department and user_data['department']:
                    department = Department(
                        id=str(uuid.uuid4()),
                        name=user_data['department'],
                        organization_id=organization_id
                    )
                    db.add(department)
                    db.flush()
                
                # Create user
                user = User(
                    id=str(uuid.uuid4()),
                    full_name=user_data['full_name'],
                    email=user_data['email'],
                    username=user_data['username'],
                    hashed_password=hash_password("default@123"),  # Default password
                    employee_id=user_data.get('employee_id'),
                    designation=user_data.get('designation'),
                    phone_number=user_data.get('phone_number'),
                    organization_id=organization_id,
                    department_id=department.id if department else None,
                    created_at=str(datetime.utcnow())
                )
                
                db.add(user)
                results["successful"] += 1
                
            except Exception as e:
                results["failed"] += 1
                results["errors"].append({
                    "row": index + 2,  # +2 because of 0-index and header row
                    "error": str(e)
                })
        
        db.commit()
        return results
    
    @staticmethod
    async def _process_pdf(file_content: bytes, organization_id: str, db: Session):
        """Process PDF files (requires additional libraries)"""
        # Implement PDF parsing logic here
        # You can use libraries like PyPDF2 or pdfplumber
        pass
