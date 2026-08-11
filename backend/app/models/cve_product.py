import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Float, Text, Boolean, Index
from app.database.database import Base


class CveProduct(Base):
    """
    One row = one CVE affecting one product (from NVD CPE).
    Used to match Asset.os_* and AssetSoftware against real affected products.
    """
    __tablename__ = "cve_products"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    cve_id = Column(String(32), nullable=False, index=True)  # e.g. CVE-2024-12345
    title = Column(String(500), nullable=True)
    description = Column(Text, nullable=True)
    severity = Column(String(20), nullable=True)  # critical|high|medium|low
    cvss_score = Column(Float, nullable=True)

    # Parsed from CPE
    vendor = Column(String(255), nullable=True, index=True)   # e.g. apache
    product = Column(String(255), nullable=True, index=True)  # e.g. http_server
    version_start = Column(String(100), nullable=True)
    version_end = Column(String(100), nullable=True)
    version_exact = Column(String(100), nullable=True)
    cpe_uri = Column(String(500), nullable=True)

    published_date = Column(DateTime(timezone=True), nullable=True)
    raw_source = Column(String(50), default="nvd")
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    __table_args__ = (
        Index("ix_cve_products_vendor_product", "vendor", "product"),
    )
