import uuid
from sqlalchemy import Column, String, Boolean, DateTime, JSON
from sqlalchemy.sql import func
from app.database.database import Base


class TrainingAssignment(Base):
    __tablename__ = "training_assignments"
    __table_args__ = {"extend_existing": True}

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=True)
    department_id = Column(String(36), nullable=True)
    user_id = Column(String(36), nullable=True)
    resource_type = Column(String(30), nullable=True)
    resource_id = Column(String(36), nullable=True)
    mandatory = Column(Boolean, default=True)
    assigned_by = Column(String(36), nullable=True)
    # Legacy: only set when resource_type == course (FK)
    course_id = Column(String(36), nullable=True)
    target_type = Column(String(20), nullable=True)
    target_ids = Column(JSON, default=list)
    created_by = Column(String(36), nullable=True)
    due_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
