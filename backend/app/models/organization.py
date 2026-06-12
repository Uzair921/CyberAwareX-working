import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text, Integer
from app.database.base import Base

class Organization(Base):
    __tablename__ = "organizations"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    
    name = Column(String, nullable=False, unique=True)
    legal_name = Column(String, nullable=True)
    display_name = Column(String, nullable=True)
    logo_url = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    
    entity_type = Column(String, default="company")
    sector = Column(String, nullable=True)
    custom_sector = Column(String, nullable=True)
    classification_type = Column(String, default="private")
    
    hq_country = Column(String, nullable=True)
    hq_city = Column(String, nullable=True)
    hq_address = Column(Text, nullable=True)
    is_multinational = Column(Boolean, default=False)
    
    primary_email = Column(String, nullable=True)
    secondary_email = Column(String, nullable=True)
    primary_phone = Column(String, nullable=True)
    mobile = Column(String, nullable=True)
    website = Column(String, nullable=True)
    
    total_branches = Column(Integer, default=0)
    total_departments = Column(Integer, default=0)
    total_users = Column(Integer, default=0)
    
    is_active = Column(Boolean, default=True)
    established_year = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_by = Column(String, nullable=True)
    updated_by = Column(String, nullable=True)
