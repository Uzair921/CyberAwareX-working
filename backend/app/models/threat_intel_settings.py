import uuid
from sqlalchemy import Column, String, Boolean, Integer, Text, DateTime
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func
from app.database.database import Base

class ThreatIntelSettings(Base):
    __tablename__ = "threat_intel_settings"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=True)
    auto_fetch_enabled = Column(Boolean, default=True)
    interval_minutes = Column(Integer, default=60)
    last_fetch_at = Column(DateTime(timezone=True), nullable=True)
    last_fetch_status = Column(String(50), nullable=True)
    last_fetch_message = Column(Text, nullable=True)
    sources_json = Column(JSONB, default=list)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
