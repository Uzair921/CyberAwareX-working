from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.sql import func
import uuid
from app.database.database import Base

class EmailTemplate(Base):
    __tablename__ = "email_templates"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False)
    subject = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    plain_text = Column(Text, default='')
    category = Column(String(50), default='custom')
    difficulty = Column(String(20), default='medium')
    from_name = Column(String(255), nullable=True)
    from_email = Column(String(255), nullable=True)
    is_prebuilt = Column(Boolean, default=False)
    is_ai_generated = Column(Boolean, default=False)
    attack_type = Column(String(50), default='email_phishing')
    usage_count = Column(Integer, default=0)
    attachments = Column(Text, default='[]')  # JSON stored as string
    created_by = Column(String(36), ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    is_ti_generated  = Column(Boolean, default=False, nullable=False)
    source_type      = Column(String(50), nullable=True)    # ti_incident | ti_feed | ti_apt | ti_cve | ti_analysis
    source_ti_id     = Column(String(36), nullable=True)
    source_title     = Column(String(500), nullable=True)
    ti_severity      = Column(String(20), nullable=True) 
    ti_attack_type   = Column(String(100), nullable=True)
