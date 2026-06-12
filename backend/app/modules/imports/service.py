import uuid
import pandas as pd
import io
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.models.user import User
from app.models.organization import Organization
from app.models.department import Department
from app.models.import_job import ImportJob

class ImportService:
    SUPPORTED_FORMATS = ['.csv', '.xlsx', '.xls']
    
    @staticmethod
    async def process_upload(db: Session, file, import_type: str, organization_id: str = None):
        job_id = str(uuid.uuid4())
        
        # Create import job record
        import_job = ImportJob(
            id=job_id,
            organization_id=organization_id,
            import_type=import_type,
            file_name=file.filename,
            status="processing",
            created_at=datetime.utcnow()
        )
        db.add(import_job)
        db.commit()
        
        # Parse file
        if file.filename.endswith('.csv'):
            data = await ImportService.parse_csv(file)
        elif file.filename.endswith(('.xlsx', '.xls')):
            data = await ImportService.parse_excel(file)
        else:
            return {"job_id": job_id, "status": "failed", "error": "Unsupported format"}
        
        # Process data
        success_count, failed_rows = await ImportService.process_import_data(
            db, data, import_type, organization_id, job_id
        )
        
        # Update job status
        import_job.status = "completed" if failed_rows == 0 else "partial"
        import_job.total_rows = len(data)
        import_job.success_rows = success_count
        import_job.failed_rows = len(failed_rows)
        import_job.errors = failed_rows
        import_job.completed_at = datetime.utcnow()
        db.commit()
        
        return {
            "job_id": job_id,
            "status": import_job.status,
            "total": len(data),
            "success": success_count,
            "failed": len(failed_rows)
        }
    
    @staticmethod
    async def parse_csv(file):
        content = await file.read()
        df = pd.read_csv(io.BytesIO(content))
        return df.to_dict('records')
    
    @staticmethod
    async def parse_excel(file):
        content = await file.read()
        df = pd.read_excel(io.BytesIO(content))
        return df.to_dict('records')
    
    @staticmethod
    async def process_import_data(db, data, import_type, organization_id, job_id):
        success_count = 0
        failed_rows = []
        
        for index, row in enumerate(data):
            try:
                if import_type == "users":
                    existing = db.query(User).filter(
                        or_(
                            User.email == row.get('email'),
                            User.username == row.get('username'),
                            User.employee_id == row.get('employee_id')
                        )
                    ).first()
                    
                    if not existing and row.get('email'):
                        user = User(
                            full_name=row.get('full_name'),
                            email=row.get('email'),
                            username=row.get('username'),
                            employee_id=row.get('employee_id'),
                            mobile_number=row.get('mobile_number'),
                            designation=row.get('designation'),
                            organization_id=organization_id,
                            hashed_password="temporary_hash",
                            is_active=True
                        )
                        db.add(user)
                        success_count += 1
                    else:
                        failed_rows.append({"row": index, "reason": "Duplicate or missing email"})
                
                if success_count % 50 == 0:
                    db.commit()
                    
            except Exception as e:
                failed_rows.append({"row": index, "reason": str(e)})
        
        db.commit()
        return success_count, failed_rows
