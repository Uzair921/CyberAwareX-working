import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, ForeignKey
from app.database.database import Base


class OrganizationFeature(Base):
    """Links an Organization to a Feature with a specific access level and optional usage limits."""
    __tablename__ = "organization_features"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False)
    feature_id = Column(String(36), ForeignKey("features.id"), nullable=False)

    access_level = Column(String(20), default="none")  # "none" | "view" | "edit"
    usage_limit = Column(Integer, nullable=True)        # e.g. max campaigns per period, null = unlimited
    usage_period = Column(String(20), nullable=True)    # e.g. "monthly", "yearly", null = no period
    usage_count = Column(Integer, default=0)            # current usage count within the period

    expires_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
