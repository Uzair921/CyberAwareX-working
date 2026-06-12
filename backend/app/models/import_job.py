import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, JSON
from sqlalchemy.sql.schema import ForeignKey
from app.database.base import Base

class ImportJob(Base):
    __tablename__ = "import_jobs"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String, ForeignKey("organizations.id"), nullable=True)
    import_type = Column(String, nullable=False)
    file_name = Column(String, nullable=True)
    status = Column(String, default="pending")
    total_rows = Column(Integer, default=0)
    success_rows = Column(Integer, default=0)
    failed_rows = Column(Integer, default=0)
    errors = Column(JSON, default=[])
    created_by = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
