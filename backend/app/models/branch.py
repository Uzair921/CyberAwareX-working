import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.database.database import Base

class Branch(Base):
    __tablename__ = "branches"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String, ForeignKey("organizations.id"), nullable=False)

    name = Column(String, nullable=False)
    code = Column(String, nullable=True)
    country = Column(String, nullable=False)
    city = Column(String, nullable=True)
    address = Column(Text, nullable=True)

    branch_email = Column(String, nullable=True)
    branch_phone = Column(String, nullable=True)
    timezone = Column(String, nullable=True)

    regional_head_id = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationship to Organization (string reference)
    organization = relationship("Organization", foreign_keys=[organization_id])
