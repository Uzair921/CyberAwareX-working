from sqlalchemy import text
from app.database.database import engine

def add_attachments_column():
    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE email_templates ADD COLUMN attachments TEXT DEFAULT '[]'"))
            conn.commit()
            print("✅ Attachments column added successfully")
        except Exception as e:
            if "Duplicate column" in str(e):
                print("ℹ️ Attachments column already exists")
            else:
                print(f"❌ Error: {e}")

if __name__ == "__main__":
    add_attachments_column()
