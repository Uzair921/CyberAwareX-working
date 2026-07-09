from sqlalchemy import Column, String, Boolean, DateTime, Text, JSON
from sqlalchemy.sql import func
from app.database.database import Base
import uuid

class ThreatIntelSettings(Base):
    __tablename__ = "threat_intel_settings"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    source_name = Column(String(100), nullable=False)
    source_type = Column(String(50), default="api")
    url = Column(String(500), nullable=True)
    api_key = Column(String(500), nullable=True)
    is_active = Column(Boolean, default=True)
    last_fetch = Column(DateTime(timezone=True), nullable=True)
    fetch_interval = Column(String(50), default="daily")
    settings = Column(JSON, default={})
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
