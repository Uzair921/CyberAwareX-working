from app.database.database import SessionLocal
from app.models.user import User
from app.models.organization import Organization
from app.models.department import Department
import bcrypt
import uuid

db = SessionLocal()

try:
    # Create Organizations
    orgs = []
    org_names = [
        ("CyberAwareX Demo", "Cybersecurity"),
        ("SUBByte", "IT / Software"),
        ("H-Electric", "Power and Energy"),
        ("Sharkbyte", "Engineering"),
        ("KSP", "Transportation"),
        ("S10", "Hospital"),
    ]

    for name, sector in org_names:
        org = Organization(
            id=str(uuid.uuid4()),
            name=name,
            sector=sector,
            hq_country="Pakistan",
            is_active=True
        )
        db.add(org)
        orgs.append(org)

    db.commit()
    print(f"✅ {len(orgs)} Organizations created!")

    # Get org ids
    org_ids = [org.id for org in orgs]

    # Create Departments for first organization
    dept_names = ["Finance", "Human Resources", "IT", "Legal & Compliance"]
    for dept_name in dept_names:
        dept = Department(
            id=str(uuid.uuid4()),
            name=dept_name,
            organization_id=org_ids[0] if org_ids else None,
            is_active=True
        )
        db.add(dept)

    # Create Departments for second organization
    dept_names2 = ["Legal & Compliance", "IT", "Operations"]
    for dept_name in dept_names2:
        dept = Department(
            id=str(uuid.uuid4()),
            name=dept_name,
            organization_id=org_ids[1] if len(org_ids) > 1 else None,
            is_active=True
        )
        db.add(dept)

    db.commit()
    print("✅ Departments created!")

    # Create Super Admin
    admin = User(
        id=str(uuid.uuid4()),
        username="superadmin",
        email="admin@cyberawarex.com",
        full_name="Super Admin",
        hashed_password=bcrypt.hashpw("admin123".encode('utf-8'), bcrypt.gensalt()).decode('utf-8'),
        role="super_admin",
        is_active=True
    )
    db.add(admin)
    db.commit()
    print("✅ Super Admin created!")
    print("   Username: superadmin")
    print("   Password: admin123")

    # Create sample users
    sample_users = [
        {"full_name": "Uzair Ahmed Zubair", "email": "uzair.ahmed@subbyte.io", "username": "uzair.ahmed"},
        {"full_name": "Test User", "email": "test@example.com", "username": "test"},
        {"full_name": "Another User", "email": "another@example.com", "username": "another"},
    ]

    for user_data in sample_users:
        user = User(
            id=str(uuid.uuid4()),
            username=user_data["username"],
            email=user_data["email"],
            full_name=user_data["full_name"],
            hashed_password=bcrypt.hashpw("changeme123".encode('utf-8'), bcrypt.gensalt()).decode('utf-8'),
            role="user",
            organization_id=org_ids[0] if org_ids else None,
            is_active=True
        )
        db.add(user)

    db.commit()
    print(f"✅ {len(sample_users)} sample users created!")

    print("✅ Database seeded successfully!")

except Exception as e:
    print(f"❌ Error: {e}")
    db.rollback()
finally:
    db.close()
