import uuid
from datetime import datetime, date
from sqlalchemy import Column, String, Text, Date, Numeric, DateTime, ForeignKey
from app.database.database import Base


class Asset(Base):
    """Generic asset inventory item, scoped to an organization (and optionally a department)."""
    __tablename__ = "assets"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False)
    department_id = Column(String(36), ForeignKey("departments.id"), nullable=True)

    name = Column(String(255), nullable=False)
    asset_tag = Column(String(100), nullable=True)          # e.g. internal inventory code
    category = Column(String(100), nullable=True)           # e.g. "Hardware", "Software", "License", "Network"
    asset_type = Column(String(100), nullable=True)         # e.g. "Laptop", "Firewall", "Antivirus License"
    status = Column(String(30), default="active")           # active | in_repair | retired | lost

    assigned_to_name = Column(String(255), nullable=True)   # free-text: who currently holds/uses it
    serial_number = Column(String(255), nullable=True)
    vendor = Column(String(255), nullable=True)
    purchase_date = Column(Date, nullable=True)
    purchase_cost = Column(Numeric(12, 2), nullable=True)
    warranty_expiry = Column(Date, nullable=True)
    location = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)

    # SOC / observability fields
    ip_address = Column(String(45), nullable=True)
    hostname = Column(String(255), nullable=True)
    mac_address = Column(String(50), nullable=True)
    os_name = Column(String(100), nullable=True)
    os_version = Column(String(100), nullable=True)
    criticality = Column(String(20), default='medium')       # critical | high | medium | low
    exposure = Column(String(20), default='internal')        # internet_facing | internal | dmz
    discovery_source = Column(String(20), default='manual')  # manual | agent | scanner | api
    last_seen = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
