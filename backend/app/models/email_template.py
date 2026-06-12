from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text
from sqlalchemy.sql import func
from app.database.database import Base
import uuid

class EmailTemplate(Base):
    __tablename__ = "email_templates"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False)
    subject = Column(String(500), nullable=False)
    content = Column(Text, nullable=False)
    plain_text = Column(Text, nullable=True)
    category = Column(String(50), default="custom")
    difficulty = Column(String(20), default="medium")
    from_name = Column(String(255), nullable=True)
    from_email = Column(String(255), nullable=True)
    is_prebuilt = Column(Boolean, default=False)
    is_ai_generated = Column(Boolean, default=False)
    usage_count = Column(Integer, default=0)
    attack_type = Column(String(50), default="email_phishing")
    target_audience = Column(Text, nullable=True)
    organization_context = Column(Text, nullable=True)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
