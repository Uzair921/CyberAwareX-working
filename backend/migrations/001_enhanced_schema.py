# Save as: /home/wazuh/CyberAwareX/backend/migrations/001_enhanced_schema.py

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine)

def migrate():
    print("🔄 Starting migration to enhanced schema...")
    
    with engine.connect() as conn:
        # 1. Add new columns to organizations table
        print("📊 Adding columns to organizations...")
        conn.execute(text("""
            ALTER TABLE organizations 
            ADD COLUMN IF NOT EXISTS legal_name VARCHAR,
            ADD COLUMN IF NOT EXISTS display_name VARCHAR,
            ADD COLUMN IF NOT EXISTS logo_url VARCHAR,
            ADD COLUMN IF NOT EXISTS description TEXT,
            ADD COLUMN IF NOT EXISTS entity_type VARCHAR DEFAULT 'company',
            ADD COLUMN IF NOT EXISTS sector VARCHAR,
            ADD COLUMN IF NOT EXISTS custom_sector VARCHAR,
            ADD COLUMN IF NOT EXISTS classification_type VARCHAR DEFAULT 'private',
            ADD COLUMN IF NOT EXISTS hq_country VARCHAR,
            ADD COLUMN IF NOT EXISTS hq_city VARCHAR,
            ADD COLUMN IF NOT EXISTS hq_address TEXT,
            ADD COLUMN IF NOT EXISTS is_multinational BOOLEAN DEFAULT false,
            ADD COLUMN IF NOT EXISTS primary_email VARCHAR,
            ADD COLUMN IF NOT EXISTS secondary_email VARCHAR,
            ADD COLUMN IF NOT EXISTS primary_phone VARCHAR,
            ADD COLUMN IF NOT EXISTS mobile VARCHAR,
            ADD COLUMN IF NOT EXISTS website VARCHAR,
            ADD COLUMN IF NOT EXISTS total_branches INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS total_departments INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS total_users INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS established_year INTEGER,
            ADD COLUMN IF NOT EXISTS notes TEXT,
            ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
            ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW(),
            ADD COLUMN IF NOT EXISTS created_by VARCHAR,
            ADD COLUMN IF NOT EXISTS updated_by VARCHAR
        """))
        
        # 2. Create branches table
        print("🏢 Creating branches table...")
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS branches (
                id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
                organization_id VARCHAR REFERENCES organizations(id) ON DELETE CASCADE,
                name VARCHAR NOT NULL,
                code VARCHAR,
                country VARCHAR NOT NULL,
                city VARCHAR,
                address TEXT,
                branch_email VARCHAR,
                branch_phone VARCHAR,
                timezone VARCHAR,
                regional_head_id VARCHAR,
                is_active BOOLEAN DEFAULT true,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW(),
                CONSTRAINT fk_branch_regional_head FOREIGN KEY (regional_head_id) REFERENCES users(id) ON DELETE SET NULL
            )
        """))
        
        # 3. Add new columns to departments table
        print("📁 Enhancing departments table...")
        conn.execute(text("""
            ALTER TABLE departments 
            ADD COLUMN IF NOT EXISTS branch_id VARCHAR REFERENCES branches(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS parent_department_id VARCHAR REFERENCES departments(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS code VARCHAR,
            ADD COLUMN IF NOT EXISTS description TEXT,
            ADD COLUMN IF NOT EXISTS manager_user_id VARCHAR REFERENCES users(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS email VARCHAR,
            ADD COLUMN IF NOT EXISTS phone VARCHAR,
            ADD COLUMN IF NOT EXISTS total_employees INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true,
            ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
            ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
        """))
        
        # 4. Add new columns to users table
        print("👥 Enhancing users table...")
        conn.execute(text("""
            ALTER TABLE users 
            ADD COLUMN IF NOT EXISTS employee_id VARCHAR UNIQUE,
            ADD COLUMN IF NOT EXISTS mobile_number VARCHAR,
            ADD COLUMN IF NOT EXISTS office_phone VARCHAR,
            ADD COLUMN IF NOT EXISTS branch_id VARCHAR REFERENCES branches(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS designation VARCHAR,
            ADD COLUMN IF NOT EXISTS manager_id VARCHAR REFERENCES users(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS joining_date DATE,
            ADD COLUMN IF NOT EXISTS profile_image VARCHAR,
            ADD COLUMN IF NOT EXISTS location VARCHAR,
            ADD COLUMN IF NOT EXISTS risk_score FLOAT DEFAULT 0.0,
            ADD COLUMN IF NOT EXISTS total_training_completed INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS last_phishing_test TIMESTAMP,
            ADD COLUMN IF NOT EXISTS phishing_fail_count INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS created_by VARCHAR,
            ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
        """))
        
        # 5. Create contacts table
        print("📞 Creating contacts table...")
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS contacts (
                id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
                organization_id VARCHAR REFERENCES organizations(id) ON DELETE CASCADE,
                contact_type VARCHAR NOT NULL,
                name VARCHAR NOT NULL,
                email VARCHAR,
                phone VARCHAR,
                designation VARCHAR,
                is_primary BOOLEAN DEFAULT false,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            )
        """))
        
        # 6. Create domains table
        print("🌐 Creating domains table...")
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS domains (
                id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
                organization_id VARCHAR REFERENCES organizations(id) ON DELETE CASCADE,
                domain_name VARCHAR NOT NULL UNIQUE,
                is_primary BOOLEAN DEFAULT false,
                verified BOOLEAN DEFAULT false,
                created_at TIMESTAMP DEFAULT NOW()
            )
        """))
        
        # 7. Create events table (for phishing/training tracking)
        print("📊 Creating events table...")
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS events (
                id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
                organization_id VARCHAR REFERENCES organizations(id) ON DELETE CASCADE,
                branch_id VARCHAR REFERENCES branches(id) ON DELETE SET NULL,
                department_id VARCHAR REFERENCES departments(id) ON DELETE SET NULL,
                user_id VARCHAR REFERENCES users(id) ON DELETE SET NULL,
                event_type VARCHAR NOT NULL,
                event_category VARCHAR,
                status VARCHAR,
                metadata JSONB,
                ip_address VARCHAR,
                user_agent TEXT,
                occurred_at TIMESTAMP DEFAULT NOW(),
                created_at TIMESTAMP DEFAULT NOW()
            )
        """))
        
        # 8. Create import_jobs table
        print("📤 Creating import_jobs table...")
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS import_jobs (
                id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
                organization_id VARCHAR REFERENCES organizations(id) ON DELETE CASCADE,
                import_type VARCHAR NOT NULL,
                file_name VARCHAR,
                status VARCHAR DEFAULT 'pending',
                total_rows INTEGER DEFAULT 0,
                success_rows INTEGER DEFAULT 0,
                failed_rows INTEGER DEFAULT 0,
                errors JSONB,
                created_by VARCHAR,
                created_at TIMESTAMP DEFAULT NOW(),
                completed_at TIMESTAMP
            )
        """))
        
        # 9. Create audit_logs table
        print("🔒 Creating audit_logs table...")
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS audit_logs (
                id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
                user_id VARCHAR REFERENCES users(id) ON DELETE SET NULL,
                organization_id VARCHAR REFERENCES organizations(id) ON DELETE CASCADE,
                action VARCHAR NOT NULL,
                entity_type VARCHAR,
                entity_id VARCHAR,
                old_values JSONB,
                new_values JSONB,
                ip_address VARCHAR,
                user_agent TEXT,
                created_at TIMESTAMP DEFAULT NOW()
            )
        """))
        
        # 10. Create indexes for performance
        print("⚡ Creating indexes...")
        conn.execute(text("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS idx_users_employee_id ON users(employee_id)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS idx_organizations_name ON organizations(name)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS idx_events_occurred_at ON events(occurred_at)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at)"))
        
        conn.commit()
        
    print("✅ Migration completed successfully!")
    
    # Update existing super admin
    update_super_admin()
    
def update_super_admin():
    db = SessionLocal()
    try:
        from app.models.user import User
        from app.core.roles import SUPER_ADMIN
        
        # Add employee_id to super admin
        admin = db.query(User).filter(User.username == "superadmin").first()
        if admin:
            admin.employee_id = "EMP_0001"
            admin.designation = "System Administrator"
            admin.mobile_number = "+1234567890"
            db.commit()
            print("✅ Super admin updated with employee_id")
    except Exception as e:
        print(f"⚠️ Could not update super admin: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    migrate()
