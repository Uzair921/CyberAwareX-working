import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey
from app.database.database import Base


class AssetSoftware(Base):
    """A single installed software/application entry on an Asset, used for CVE matching."""
    __tablename__ = "asset_software"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    asset_id = Column(String(36), ForeignKey("assets.id"), nullable=False)

    name = Column(String(255), nullable=False)      # e.g. "Apache HTTP Server"
    version = Column(String(100), nullable=True)     # e.g. "2.4.41"
    vendor = Column(String(255), nullable=True)      # e.g. "Apache Software Foundation"

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
