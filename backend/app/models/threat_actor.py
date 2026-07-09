"""
Threat Actor Model - Complete intelligence from all sources
"""
from sqlalchemy import Column, String, Integer, DateTime, Text, JSON, Float, Boolean
from sqlalchemy.sql import func
from app.database.database import Base
import uuid

class ThreatActor(Base):
    """Complete Threat Actor Intelligence from ALL sources"""
    __tablename__ = "threat_actors"
    
    # Basic Info
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False, index=True)
    aliases = Column(JSON, default=[])  # All known aliases
    threat_type = Column(String(50), default="APT")  # APT, Ransomware, Hacktivist, Cybercrime
    
    # Attribution
    origin = Column(String(100), nullable=True)  # Country
    origin_confidence = Column(String(20), default="High")  # High, Medium, Low
    motivation = Column(JSON, default=[])  # Financial, Espionage, Destruction, etc.
    first_seen = Column(String(20), nullable=True)
    last_seen = Column(String(20), nullable=True)
    status = Column(String(50), default="Active")
    
    # Intelligence Data
    description = Column(Text, nullable=True)
    summary = Column(String(500), nullable=True)
    
    # MITRE Data
    mitre_id = Column(String(100), nullable=True, index=True)
    techniques = Column(JSON, default=[])  # Full technique objects
    technique_count = Column(Integer, default=0)
    
    # Malware/Software
    associated_malware = Column(JSON, default=[])  # List of malware names
    malware_count = Column(Integer, default=0)
    
    # Vulnerabilities
    related_cves = Column(JSON, default=[])  # List of CVEs
    cve_count = Column(Integer, default=0)
    
    # Targets
    target_countries = Column(JSON, default=[])  # List of countries
    target_sectors = Column(JSON, default=[])  # List of industries/sectors
    target_count = Column(Integer, default=0)
    
    # Campaigns
    campaigns = Column(JSON, default=[])  # List of known campaigns
    campaign_count = Column(Integer, default=0)
    
    # IOCs
    ioc_count = Column(Integer, default=0)
    iocs = Column(JSON, default=[])  # Sample IOCs
    
    # Statistics
    incident_count = Column(Integer, default=0)
    news_count = Column(Integer, default=0)
    audience_score = Column(Float, default=0.0)  # Based on activity
    
    # Source Tracking
    sources = Column(JSON, default=[])  # Where data came from
    last_updated = Column(DateTime(timezone=True), onupdate=func.now())
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    # Full raw data from sources
    raw_mitre_data = Column(JSON, default={})
    raw_wikipedia_data = Column(JSON, default={})
    raw_socradar_data = Column(JSON, default={})
    raw_other_data = Column(JSON, default={})

class ThreatActorSource(Base):
    """Track data sources for threat actors"""
    __tablename__ = "threat_actor_sources"
    
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    actor_id = Column(String(36), nullable=False, index=True)
    source_name = Column(String(100), nullable=False)  # mitre, wikipedia, socradar, etc.
    source_url = Column(String(500), nullable=True)
    fetched_at = Column(DateTime(timezone=True), server_default=func.now())
    data_hash = Column(String(64), nullable=True)
    is_active = Column(Boolean, default=True)
