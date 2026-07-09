from app.database.database import engine
from sqlalchemy import text

with engine.connect() as conn:
    # Disable foreign key checks
    conn.execute(text("SET session_replication_role = 'replica';"))
    conn.commit()
    
    # Drop all tables with CASCADE
    conn.execute(text("DROP TABLE IF EXISTS email_templates CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS campaign_events CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS campaigns CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS threat_feeds CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS threat_incidents CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS threat_intel_settings CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS contacts CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS domains CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS users CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS departments CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS branches CASCADE;"))
    conn.execute(text("DROP TABLE IF EXISTS organizations CASCADE;"))
    
    # Re-enable foreign key checks
    conn.execute(text("SET session_replication_role = 'origin';"))
    conn.commit()
    print("✅ All tables dropped successfully!")
