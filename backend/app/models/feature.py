import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, Text, DateTime
from app.database.database import Base


class Feature(Base):
    """Master catalog of platform features that can be assigned to organizations."""
    __tablename__ = "features"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    key = Column(String(100), unique=True, nullable=False)  # e.g. "phishing_campaigns"
    name = Column(String(255), nullable=False)              # e.g. "Phishing Campaigns"
    description = Column(Text, nullable=True)
    category = Column(String(100), nullable=True)           # e.g. "Training", "Reporting"
    is_active = Column(Boolean, default=True)                # whether this feature can still be assigned

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
