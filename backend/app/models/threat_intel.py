from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, JSON
from sqlalchemy.sql import func
from app.database.database import Base
import uuid

class ThreatIncident(Base):
    __tablename__ = "threat_incidents"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String(500), nullable=False)
    description = Column(Text)
    severity = Column(String(20))
    source = Column(String(200))
    source_url = Column(String(500))
    indicators = Column(JSON)
    mitigation = Column(Text)
    status = Column(String(50), default="active")
    published_date = Column(DateTime)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

class ThreatFeed(Base):
    __tablename__ = "threat_feeds"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String(500))
    summary = Column(Text)
    link = Column(String(500))
    source = Column(String(200))
    category = Column(String(50))
    published_date = Column(DateTime)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
