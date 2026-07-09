from app.database.database import SessionLocal
from app.models.email_template import EmailTemplate
from app.models.user import User
import uuid

db = SessionLocal()

# Get super admin user
admin = db.query(User).filter(User.email == "admin@cyberawarex.com").first()
if not admin:
    admin = db.query(User).first()
    if not admin:
        print("❌ No user found! Please create a user first.")
        exit()

# Check if prebuilt templates already exist
existing = db.query(EmailTemplate).filter(EmailTemplate.is_prebuilt == True).count()
if existing > 0:
    print(f"✅ Pre-built templates already exist ({existing} found)")
    db.close()
    exit()

# Pre-built templates
prebuilt_data = [
    {
        "name": "Password Expiry Alert",
        "subject": "URGENT: Your password expires in 24 hours",
        "category": "phishing",
        "difficulty": "easy",
        "from_name": "IT Security Team",
        "from_email": "security@company.com",
        "content": """<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <h2 style="color: #d32f2f;">⚠️ Password Expiration Notice</h2>
            <p>Dear {{user_name}},</p>
            <p>Your password will expire in <strong>24 hours</strong>.</p>
            <p>To avoid interruption of service, please verify your account immediately.</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="{{phishing_link}}" style="display: inline-block; padding: 12px 30px; background: #1976d2; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify My Account →</a>
            </div>
            <p style="color: #666; font-size: 12px;">This is an automated message from IT Security Team.</p>
        </div>"""
    },
    {
        "name": "CEO Urgent Payment Request",
        "subject": "URGENT: Wire transfer needed immediately",
        "category": "whaling",
        "difficulty": "hard",
        "from_name": "CEO Office",
        "from_email": "ceo@company.com",
        "content": """<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <h2 style="color: #d32f2f;">🚨 URGENT: Wire Transfer Required</h2>
            <p>Dear {{user_name}},</p>
            <p>We need to process an urgent vendor payment immediately.</p>
            <p>Please review and approve the payment request as soon as possible.</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="{{phishing_link}}" style="display: inline-block; padding: 12px 30px; background: #d32f2f; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">Approve Payment →</a>
            </div>
            <p style="color: #666; font-size: 12px;">Confidential - CEO Office Communication</p>
        </div>"""
    },
    {
        "name": "LinkedIn Connection Request",
        "subject": "You have 5 new connection requests",
        "category": "social_media",
        "difficulty": "easy",
        "from_name": "LinkedIn Notifications",
        "from_email": "notifications@linkedin.com",
        "content": """<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <h2 style="color: #0a66c2;">🔔 New LinkedIn Activity</h2>
            <p>Hi {{user_name}},</p>
            <p>You have <strong>5 new connection requests</strong> waiting for you.</p>
            <p>Expand your professional network by reviewing these requests.</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="{{phishing_link}}" style="display: inline-block; padding: 12px 30px; background: #0a66c2; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">View Requests →</a>
            </div>
            <p style="color: #666; font-size: 12px;">LinkedIn Notification Service</p>
        </div>"""
    },
    {
        "name": "Invoice #INV-2024-001",
        "subject": "Overdue Invoice - Immediate Payment Required",
        "category": "attachment",
        "difficulty": "medium",
        "from_name": "Accounts Payable",
        "from_email": "accounts@company.com",
        "content": """<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <h2 style="color: #d32f2f;">⚠️ Overdue Invoice Notice</h2>
            <p>Dear {{user_name}},</p>
            <p>Invoice #INV-2024-001 is now <strong>15 days overdue</strong>.</p>
            <p>Please review the attached invoice and process payment immediately to avoid late fees.</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="{{phishing_link}}" style="display: inline-block; padding: 12px 30px; background: #d32f2f; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">View Invoice →</a>
            </div>
            <p style="color: #666; font-size: 12px;">Accounts Payable Department</p>
        </div>"""
    }
]

# Insert templates
count = 0
for data in prebuilt_data:
    template = EmailTemplate(
        id=str(uuid.uuid4()),
        name=data["name"],
        subject=data["subject"],
        content=data["content"],
        plain_text="",
        category=data["category"],
        difficulty=data["difficulty"],
        from_name=data["from_name"],
        from_email=data["from_email"],
        is_prebuilt=True,
        is_ai_generated=False,
        attack_type="email_phishing",
        created_by=admin.id,
        attachments="[]",
        usage_count=0
    )
    db.add(template)
    count += 1

db.commit()
db.close()

print(f"✅ Successfully seeded {count} pre-built templates!")
print("📝 Templates are now in the database and can be managed dynamically.")
