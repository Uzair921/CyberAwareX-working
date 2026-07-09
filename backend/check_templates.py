from app.database.database import SessionLocal
from app.models.email_template import EmailTemplate

db = SessionLocal()
templates = db.query(EmailTemplate).all()
print(f"Found {len(templates)} templates in database")
for t in templates:
    print(f"ID: {t.id}, Name: {t.name}, Prebuilt: {t.is_prebuilt}")
db.close()
