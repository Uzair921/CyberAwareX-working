from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database.database import Base
import uuid

class Organization(Base):
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False)
    legal_name = Column(String(255), nullable=True)
    display_name = Column(String(255), nullable=True)
    entity_type = Column(String(50), default="company")
    sector = Column(String(100), nullable=True)
    custom_sector = Column(String(100), nullable=True)
    classification_type = Column(String(50), default="private")
    hq_country = Column(String(100), nullable=True)
    hq_city = Column(String(100), nullable=True)
    hq_address = Column(Text, nullable=True)
    primary_email = Column(String(255), nullable=True)
    secondary_email = Column(String(255), nullable=True)
    primary_phone = Column(String(50), nullable=True)
    mobile = Column(String(50), nullable=True)
    website = Column(String(255), nullable=True)
    is_multinational = Column(Boolean, default=False)
    established_year = Column(Integer, nullable=True)
    is_active = Column(Boolean, default=True)
    description = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    logo_url = Column(String(500), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships - using string references with proper import order
    departments = relationship("Department", foreign_keys="Department.organization_id", cascade="all, delete-orphan", overlaps="organization")
    users = relationship("User", foreign_keys="User.organization_id", cascade="all, delete-orphan", overlaps="organization")
    branches = relationship("Branch", foreign_keys="Branch.organization_id", cascade="all, delete-orphan", overlaps="organization")
