import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text, JSON
from sqlalchemy.sql.schema import ForeignKey
from app.database.base import Base

class CampaignEvent(Base):
    __tablename__ = "campaign_events"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    campaign_id = Column(String, ForeignKey("campaigns.id"), nullable=False)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    
    # Event type: sent, opened, clicked, attachment_downloaded, credential_submitted, reported
    event_type = Column(String, nullable=False)
    
    # Tracking data
    ip_address = Column(String, nullable=True)
    user_agent = Column(Text, nullable=True)
    extra_data = Column(JSON, default={})  # Renamed from 'metadata' to avoid conflict
    
    created_at = Column(DateTime, default=datetime.utcnow)
