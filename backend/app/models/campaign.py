from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, ForeignKey, Enum, JSON
from sqlalchemy.sql import func
import uuid
import enum
from app.database.database import Base

class CampaignStatus(str, enum.Enum):
    DRAFT = "draft"
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    PAUSED = "paused"
    FAILED = "failed"

class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(Enum(CampaignStatus), default=CampaignStatus.DRAFT)
    template_id = Column(String(36), ForeignKey("email_templates.id"), nullable=True)
    created_by = Column(String(36), ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    scheduled_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    total_recipients = Column(Integer, default=0)
    sent_count = Column(Integer, default=0)
    opened_count = Column(Integer, default=0)
    clicked_count = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    target_departments = Column(JSON, default=list)
    target_user_ids = Column(JSON, default=list)
    reported_count = Column(Integer, default=0)
    ignored_count = Column(Integer, default=0)
    organization_id = Column(String(36), nullable=True)
    launched_at = Column(DateTime(timezone=True), nullable=True)
    email_config_id = Column(String(36), nullable=True)
