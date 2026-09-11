import uuid
from sqlalchemy import Column, String, Text, Date, DateTime, JSON
from sqlalchemy.sql import func
from app.database.database import Base

class SecurityPolicy(Base):
    __tablename__ = "security_policies"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=False, index=True)
    title = Column(String(500), nullable=False)
    policy_type = Column(String(50), default="internal")
    status = Column(String(30), default="draft")
    version = Column(String(30), default="1.0")
    framework_codes = Column(JSON, default=list)
    summary = Column(Text, nullable=True)
    content = Column(Text, nullable=True)
    owner_name = Column(String(255), nullable=True)
    review_date = Column(Date, nullable=True)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class OrgControlStatus(Base):
    __tablename__ = "org_control_status"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=False, index=True)
    control_id = Column(String(36), nullable=False)
    status = Column(String(20), default="unknown")  # pass|fail|partial|unknown|na
    evidence_notes = Column(Text, nullable=True)
    updated_by = Column(String(36), nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
