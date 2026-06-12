import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, JSON
from sqlalchemy.sql.schema import ForeignKey
from app.database.base import Base

class Event(Base):
    __tablename__ = "events"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    
    organization_id = Column(String, ForeignKey("organizations.id"), nullable=True)
    branch_id = Column(String, ForeignKey("branches.id"), nullable=True)
    department_id = Column(String, ForeignKey("departments.id"), nullable=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    
    event_type = Column(String, nullable=False)
    event_category = Column(String, nullable=True)
    status = Column(String, default="success")
    
    metadata = Column(JSON, default={})
    ip_address = Column(String, nullable=True)
    user_agent = Column(String, nullable=True)
    
    occurred_at = Column(DateTime, default=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)
