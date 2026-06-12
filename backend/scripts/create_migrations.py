#!/usr/bin/env python3
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost/cyberawarex")
engine = create_engine(DATABASE_URL)

def run_migrations():
    with engine.connect() as conn:
        # Create import_jobs table if not exists
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS import_jobs (
                id VARCHAR PRIMARY KEY,
                organization_id VARCHAR REFERENCES organizations(id),
                import_type VARCHAR NOT NULL,
                file_name VARCHAR,
                status VARCHAR DEFAULT 'pending',
                total_rows INTEGER DEFAULT 0,
                success_rows INTEGER DEFAULT 0,
                failed_rows INTEGER DEFAULT 0,
                errors JSONB DEFAULT '[]',
                created_by VARCHAR,
                created_at TIMESTAMP DEFAULT NOW(),
                completed_at TIMESTAMP
            )
        """))
        
        # Create events table if not exists
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS events (
                id VARCHAR PRIMARY KEY,
                organization_id VARCHAR REFERENCES organizations(id),
                branch_id VARCHAR REFERENCES branches(id),
                department_id VARCHAR REFERENCES departments(id),
                user_id VARCHAR REFERENCES users(id),
                event_type VARCHAR NOT NULL,
                event_category VARCHAR,
                status VARCHAR DEFAULT 'success',
                metadata JSONB DEFAULT '{}',
                ip_address VARCHAR,
                user_agent TEXT,
                occurred_at TIMESTAMP DEFAULT NOW(),
                created_at TIMESTAMP DEFAULT NOW()
            )
        """))
        
        conn.commit()
        print("✅ Migrations completed successfully!")

if __name__ == "__main__":
    run_migrations()
