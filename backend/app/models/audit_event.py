import uuid
from sqlalchemy import Column, String, Integer, Boolean, Text, DateTime
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func
from app.database.database import Base

class AuditEvent(Base):
    __tablename__ = "audit_events"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), index=True)
    actor_user_id = Column(String(36), nullable=True)
    actor_email = Column(String(255), nullable=True)
    actor_role = Column(String(50), nullable=True)
    action = Column(String(100), nullable=False, index=True)
    category = Column(String(50), nullable=False, index=True)
    severity = Column(String(20), default="info", index=True)
    resource_type = Column(String(80), nullable=True)
    resource_id = Column(String(36), nullable=True)
    message = Column(Text, nullable=True)
    details_json = Column(JSONB, default=dict)
    ip_address = Column(String(64), nullable=True)
    user_agent = Column(Text, nullable=True)
    request_path = Column(String(500), nullable=True)
    request_method = Column(String(10), nullable=True)
    status = Column(String(20), default="success")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

class AuditSettings(Base):
    __tablename__ = "audit_settings"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), unique=True, nullable=False)
    retention_days = Column(Integer, default=90)
    export_enabled = Column(Boolean, default=True)
    syslog_enabled = Column(Boolean, default=False)
    syslog_host = Column(String(255), nullable=True)
    syslog_port = Column(Integer, default=514)
    syslog_protocol = Column(String(10), default="udp")
    syslog_facility = Column(String(30), default="auth")
    email_enabled = Column(Boolean, default=False)
    email_config_id = Column(String(36), nullable=True)
    email_to = Column(Text, nullable=True)
    email_min_severity = Column(String(20), default="high")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
