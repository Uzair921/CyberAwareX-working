import uuid
from sqlalchemy import Column, String, Integer, Text, Boolean, DateTime, Float, ForeignKey, JSON
from sqlalchemy.sql import func
from app.database.database import Base


class ArchitectureGraph(Base):
    __tablename__ = "architecture_graphs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=False, index=True)
    kind = Column(String(20), default="as_is")  # as_is | to_be
    name = Column(String(255), default="Current Architecture")
    version = Column(Integer, default=1)
    zones_json = Column(JSON, default=list)
    nodes_json = Column(JSON, default=list)
    edges_json = Column(JSON, default=list)
    meta_json = Column(JSON, default=dict)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class ArchitectureProfile(Base):
    __tablename__ = "architecture_profiles"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), unique=True, nullable=False)
    sector = Column(String(100), nullable=True)
    country = Column(String(10), nullable=True)
    size_band = Column(String(30), nullable=True)
    deployment_model = Column(String(30), nullable=True)
    selected_frameworks = Column(JSON, default=list)
    maturity_score = Column(Float, nullable=True)
    notes = Column(Text, nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class SecurityFramework(Base):
    __tablename__ = "security_frameworks"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    code = Column(String(50), unique=True, nullable=False)
    name = Column(String(255), nullable=False)
    version = Column(String(30), nullable=True)
    framework_type = Column(String(30), default="technical")
    regions = Column(JSON, default=list)
    sectors = Column(JSON, default=list)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)


class SecurityControl(Base):
    __tablename__ = "security_controls"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    framework_id = Column(String(36), ForeignKey("security_frameworks.id", ondelete="CASCADE"), nullable=False)
    control_code = Column(String(50), nullable=False)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    architecture_impact = Column(String(50), nullable=True)
    evidence_hooks = Column(JSON, default=list)
