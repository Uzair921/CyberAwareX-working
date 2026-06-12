import uuid
from datetime import datetime, date
from sqlalchemy import Column, String, Boolean, DateTime, Date, Integer, Float, Text
from app.database.base import Base
from app.core.roles import USER

class User(Base):
    __tablename__ = "users"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    
    # Basic Info
    full_name = Column(String, nullable=False)
    username = Column(String, unique=True, nullable=False)
    email = Column(String, unique=True, nullable=False)
    employee_id = Column(String, unique=True, nullable=True)
    
    # Contact Info
    secondary_email = Column(String, nullable=True)
    mobile_number = Column(String, nullable=True)
    office_phone = Column(String, nullable=True)
    phone_extension = Column(String, nullable=True)
    
    # Organization Mapping
    organization_id = Column(String, nullable=True)
    branch_id = Column(String, nullable=True)
    department_id = Column(String, nullable=True)
    
    # Employment Details
    designation = Column(String, nullable=True)
    manager_id = Column(String, nullable=True)
    joining_date = Column(Date, nullable=True)
    status = Column(String, default="active")
    
    # Profile
    profile_image = Column(String, nullable=True)
    location = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    tags = Column(String, nullable=True)
    
    # Security
    hashed_password = Column(String, nullable=False)
    role = Column(String, default=USER)
    is_active = Column(Boolean, default=True)
    
    # Risk & Training
    risk_score = Column(Float, default=0.0)
    total_training_completed = Column(Integer, default=0)
    last_phishing_test = Column(DateTime, nullable=True)
    phishing_fail_count = Column(Integer, default=0)
    
    # Audit
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_by = Column(String, nullable=True)
