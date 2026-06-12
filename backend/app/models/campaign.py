import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text, Integer, Float, JSON
from sqlalchemy.sql.schema import ForeignKey
from app.database.base import Base
import enum

class CampaignStatus(str, enum.Enum):
    DRAFT = "draft"
    SCHEDULED = "scheduled"
    ACTIVE = "active"
    COMPLETED = "completed"
    PAUSED = "paused"
    CANCELLED = "cancelled"

class Campaign(Base):
    __tablename__ = "campaigns"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    
    # Template
    template_id = Column(String, ForeignKey("email_templates.id"), nullable=True)
    
    # Status
    status = Column(String, default=CampaignStatus.DRAFT)
    
    # Schedule
    scheduled_at = Column(DateTime, nullable=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    
    # Stats
    total_targets = Column(Integer, default=0)
    sent_count = Column(Integer, default=0)
    opened_count = Column(Integer, default=0)
    clicked_count = Column(Integer, default=0)
    submitted_count = Column(Integer, default=0)
    reported_count = Column(Integer, default=0)
    
    # Targeting
    target_organizations = Column(JSON, default=[])  # List of organization IDs
    target_departments = Column(JSON, default=[])   # List of department IDs
    target_designations = Column(JSON, default=[])  # List of designations
    
    # Created by
    created_by = Column(String, ForeignKey("users.id"), nullable=True)
    organization_id = Column(String, ForeignKey("organizations.id"), nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
