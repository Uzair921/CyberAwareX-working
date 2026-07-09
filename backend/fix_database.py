#!/usr/bin/env python3
"""
Run this script to fix database schema issues
"""
from app.database.database import engine, Base
from app.models.organization import Organization
from app.models.department import Department
from app.models.branch import Branch
from app.models.user import User
from app.models.email_template import EmailTemplate
from app.models.campaign import Campaign
from app.models.threat_intel import ThreatIncident, ThreatFeed
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def fix_database():
    logger.info("🔧 Fixing database schema...")
    
    # Drop and recreate all tables (CAUTION: This will delete all data)
    # Base.metadata.drop_all(bind=engine)
    # Base.metadata.create_all(bind=engine)
    
    # Or just create missing tables
    Base.metadata.create_all(bind=engine)
    
    logger.info("✅ Database schema fixed successfully!")

if __name__ == "__main__":
    fix_database()
