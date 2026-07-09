from app.database.database import engine, Base
from sqlalchemy import text

def drop_all_tables():
    with engine.connect() as conn:
        # Disable foreign key checks for PostgreSQL
        conn.execute(text("SET session_replication_role = 'replica';"))
        conn.commit()
        
        # Drop all tables
        Base.metadata.drop_all(bind=engine)
        conn.execute(text("SET session_replication_role = 'origin';"))
        conn.commit()
        print("✅ All tables dropped successfully")

def create_all_tables():
    Base.metadata.create_all(bind=engine)
    print("✅ All tables created successfully")

if __name__ == "__main__":
    try:
        print("🔄 Dropping all tables...")
        drop_all_tables()
        print("🔄 Creating all tables...")
        create_all_tables()
        print("✅ Database reset complete!")
    except Exception as e:
        print(f"❌ Error: {e}")
