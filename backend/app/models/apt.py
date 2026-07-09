from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, JSON
from sqlalchemy.sql import func
from app.database.database import Base
import uuid

class APTGroup(Base):
    """APT Groups from MITRE ATT&CK and other sources"""
    __tablename__ = "apt_groups"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    mitre_id = Column(String(100), unique=True, nullable=True)
    name = Column(String(255), nullable=False)
    aliases = Column(JSON, default=[])
    description = Column(Text, nullable=True)
    origin = Column(String(100), nullable=True)  # Russia, China, etc.
    status = Column(String(50), default="Active")
    techniques = Column(JSON, default=[])  # MITRE technique IDs
    software = Column(JSON, default=[])    # Tools used
    target_industries = Column(JSON, default=[])
    motivation = Column(JSON, default=[])
    active_since = Column(String(20), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    last_sync = Column(DateTime(timezone=True), nullable=True)
    
    # Statistics
    incident_count = Column(Integer, default=0)
    ioc_count = Column(Integer, default=0)
