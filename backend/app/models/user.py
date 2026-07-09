from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database.database import Base
import uuid

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    username = Column(String(100), unique=True, nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    full_name = Column(String(255), nullable=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="user")
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=True)
    is_active = Column(Boolean, default=True)

    mfa_secret = Column(String(255), nullable=True)
    mfa_enabled = Column(Boolean, default=False)

    employee_id = Column(String(100), nullable=True)
    secondary_email = Column(String(255), nullable=True)
    mobile_number = Column(String(20), nullable=True)
    office_phone = Column(String(20), nullable=True)
    phone_extension = Column(String(10), nullable=True)
    department_id = Column(String(36), ForeignKey("departments.id"), nullable=True)
    branch_id = Column(String(36), ForeignKey("branches.id"), nullable=True)
    designation = Column(String(255), nullable=True)
    manager_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    joining_date = Column(DateTime, nullable=True)
    status = Column(String(50), default="active")
    location = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)
    tags = Column(String(500), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Self-referential relationship: a user can have a manager (another user)
    manager = relationship("User", remote_side=[id], foreign_keys=[manager_id])
