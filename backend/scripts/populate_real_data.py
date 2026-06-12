#!/usr/bin/env python3
import sys
import os

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from datetime import datetime, timedelta
import random
import bcrypt
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Import app modules
from app.models.organization import Organization
from app.models.branch import Branch
from app.models.department import Department
from app.models.user import User
from app.database.database import SessionLocal
from app.core.roles import ORG_ADMIN, MANAGER, USER, SUPER_ADMIN

def hash_password(password: str) -> str:
    """Hash a password using bcrypt"""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

class RealDataPopulator:
    def __init__(self, db):
        self.db = db
        
    def create_real_organizations(self):
        """Create REAL organizations with complete data"""
        
        organizations = [
            {
                "name": "TechSecure Pakistan",
                "legal_name": "TechSecure (Pvt) Ltd",
                "entity_type": "company",
                "sector": "Cybersecurity",
                "classification_type": "private",
                "hq_country": "Pakistan",
                "hq_city": "Karachi",
                "hq_address": "Plot 123, IT Park, Gulshan-e-Iqbal",
                "primary_email": "info@techsecure.pk",
                "primary_phone": "+92-21-34567890",
                "website": "https://techsecure.pk",
                "is_multinational": False,
                "established_year": 2018,
                "is_active": True
            },
            {
                "name": "Global Bank UAE",
                "legal_name": "Global Bank LLC",
                "entity_type": "company",
                "sector": "Banking",
                "classification_type": "public",
                "hq_country": "UAE",
                "hq_city": "Dubai",
                "hq_address": "Business Bay, Tower A",
                "primary_email": "contact@globalbank.ae",
                "primary_phone": "+971-4-5678901",
                "website": "https://globalbank.ae",
                "is_multinational": True,
                "established_year": 2005,
                "is_active": True
            },
            {
                "name": "Aga Khan University Hospital",
                "legal_name": "Aga Khan University Hospital",
                "entity_type": "hospital",
                "sector": "Hospital",
                "classification_type": "non_profit",
                "hq_country": "Pakistan",
                "hq_city": "Karachi",
                "hq_address": "Stadium Road",
                "primary_email": "info@aku.edu",
                "primary_phone": "+92-21-34930051",
                "website": "https://hospitals.aku.edu",
                "is_multinational": False,
                "established_year": 1985,
                "is_active": True
            },
            {
                "name": "AirBlue Aviation",
                "legal_name": "AirBlue Airlines",
                "entity_type": "company",
                "sector": "Airlines & Aviation",
                "classification_type": "private",
                "hq_country": "Pakistan",
                "hq_city": "Karachi",
                "hq_address": "Jinnah International Airport",
                "primary_email": "careers@airblue.com",
                "primary_phone": "+92-21-99070000",
                "website": "https://airblue.com",
                "is_multinational": True,
                "established_year": 2003,
                "is_active": True
            },
            {
                "name": "Pakistan Civil Aviation Authority",
                "legal_name": "PCAA",
                "entity_type": "government_department",
                "sector": "Government",
                "classification_type": "government",
                "hq_country": "Pakistan",
                "hq_city": "Islamabad",
                "hq_address": "Airport Avenue",
                "primary_email": "info@caa.gov.pk",
                "primary_phone": "+92-51-9201234",
                "website": "https://caa.gov.pk",
                "is_multinational": False,
                "established_year": 1982,
                "is_active": True
            }
        ]
        
        created_orgs = []
        for org_data in organizations:
            # Check if exists
            existing = self.db.query(Organization).filter(
                Organization.name == org_data["name"]
            ).first()
            
            if existing:
                print(f"⚠️ Organization '{org_data['name']}' already exists")
                created_orgs.append(existing)
                continue
                
            org = Organization(**org_data)
            self.db.add(org)
            self.db.flush()
            print(f"✅ Created organization: {org.name} (ID: {org.id})")
            created_orgs.append(org)
            
        self.db.commit()
        return created_orgs
    
    def create_branches_for_multinational(self, organizations):
        """Add branches for multinational organizations"""
        
        branches_data = {
            "Global Bank UAE": [
                {"name": "Dubai Main Branch", "country": "UAE", "city": "Dubai", "code": "DXB001", "is_active": True},
                {"name": "Abu Dhabi Branch", "country": "UAE", "city": "Abu Dhabi", "code": "AUH001", "is_active": True},
                {"name": "Karachi Branch", "country": "Pakistan", "city": "Karachi", "code": "KHI001", "is_active": True},
                {"name": "London Branch", "country": "United Kingdom", "city": "London", "code": "LDN001", "is_active": True}
            ],
            "AirBlue Aviation": [
                {"name": "Karachi Hub", "country": "Pakistan", "city": "Karachi", "code": "KHI-HUB", "is_active": True},
                {"name": "Lahore Hub", "country": "Pakistan", "city": "Lahore", "code": "LHE-HUB", "is_active": True},
                {"name": "Dubai Office", "country": "UAE", "city": "Dubai", "code": "DXB-OFF", "is_active": True},
                {"name": "Manchester Office", "country": "United Kingdom", "city": "Manchester", "code": "MAN-OFF", "is_active": True}
            ]
        }
        
        for org in organizations:
            if org.name in branches_data:
                for branch_data in branches_data[org.name]:
                    existing = self.db.query(Branch).filter(
                        Branch.organization_id == org.id,
                        Branch.name == branch_data["name"]
                    ).first()
                    
                    if not existing:
                        branch = Branch(
                            organization_id=org.id,
                            **branch_data
                        )
                        self.db.add(branch)
                        print(f"  📍 Added branch: {branch.name} for {org.name}")
        
        self.db.commit()
    
    def create_real_departments(self, organizations):
        """Create REAL departments for each organization"""
        
        dept_templates = {
            "default": [
                {"name": "Executive Management", "code": "EXEC", "description": "C-Level executives and board", "is_active": True},
                {"name": "Human Resources", "code": "HR", "description": "Recruitment, payroll, employee relations", "is_active": True},
                {"name": "Information Technology", "code": "IT", "description": "IT infrastructure, support, development", "is_active": True},
                {"name": "Finance & Accounting", "code": "FIN", "description": "Financial operations, budgeting", "is_active": True},
                {"name": "Legal & Compliance", "code": "LEGAL", "description": "Legal affairs, compliance", "is_active": True}
            ],
            "Banking": [
                {"name": "Retail Banking", "code": "RB", "description": "Individual customer banking", "is_active": True},
                {"name": "Corporate Banking", "code": "CB", "description": "Corporate clients", "is_active": True},
                {"name": "Investment Banking", "code": "IB", "description": "Investment services", "is_active": True},
                {"name": "Risk Management", "code": "RISK", "description": "Credit and market risk", "is_active": True},
                {"name": "Treasury", "code": "TREASURY", "description": "Liquidity management", "is_active": True}
            ],
            "Hospital": [
                {"name": "Emergency Department", "code": "ER", "description": "Emergency care", "is_active": True},
                {"name": "Surgery", "code": "SURG", "description": "Surgical operations", "is_active": True},
                {"name": "Nursing", "code": "NURSE", "description": "Nursing staff", "is_active": True},
                {"name": "Pharmacy", "code": "PHARM", "description": "Medication dispensing", "is_active": True},
                {"name": "Radiology", "code": "RAD", "description": "Medical imaging", "is_active": True}
            ],
            "Airlines & Aviation": [
                {"name": "Flight Operations", "code": "OPS", "description": "Flight crew and operations", "is_active": True},
                {"name": "Ground Services", "code": "GRD", "description": "Ground handling", "is_active": True},
                {"name": "Engineering", "code": "ENG", "description": "Aircraft maintenance", "is_active": True},
                {"name": "Cabin Crew", "code": "CABIN", "description": "Flight attendants", "is_active": True},
                {"name": "Safety & Security", "code": "SAFETY", "description": "Aviation safety", "is_active": True}
            ],
            "Government": [
                {"name": "Administration", "code": "ADMIN", "description": "General administration", "is_active": True},
                {"name": "Regulatory Affairs", "code": "REG", "description": "Regulatory compliance", "is_active": True},
                {"name": "Planning & Development", "code": "PLAN", "description": "Strategic planning", "is_active": True},
                {"name": "Finance", "code": "FIN", "description": "Government finance", "is_active": True},
                {"name": "Legal", "code": "LEGAL", "description": "Legal affairs", "is_active": True}
            ]
        }
        
        for org in organizations:
            # Select department template based on sector
            template_key = org.sector if org.sector in dept_templates else "default"
            depts = dept_templates[template_key]
            
            for dept_data in depts:
                existing = self.db.query(Department).filter(
                    Department.organization_id == org.id,
                    Department.name == dept_data["name"]
                ).first()
                
                if not existing:
                    department = Department(
                        organization_id=org.id,
                        **dept_data
                    )
                    self.db.add(department)
                    print(f"  📁 Added department: {dept_data['name']} for {org.name}")
        
        self.db.commit()
    
    def create_real_users(self, organizations, departments):
        """Create REAL employees with complete profiles"""
        
        admin_id = None
        
        for org in organizations:
            org_depts = [d for d in departments if d.organization_id == org.id]
            if not org_depts:
                continue
                
            # Create Org Admin
            admin_email = f"admin@{org.name.lower().replace(' ', '')}.com"
            existing_admin = self.db.query(User).filter(User.email == admin_email).first()
            
            if not existing_admin:
                admin = User(
                    full_name=f"{org.name} Administrator",
                    email=admin_email,
                    username=f"admin_{org.name.lower().replace(' ', '_')}",
                    employee_id=f"ADMIN_{org.id[:8]}",
                    hashed_password=hash_password("Admin@123"),
                    role=ORG_ADMIN,
                    organization_id=org.id,
                    designation="Organization Administrator",
                    mobile_number="+1234567890",
                    joining_date=datetime.now().date(),
                    is_active=True
                )
                self.db.add(admin)
                self.db.flush()
                admin_id = admin.id
                print(f"  👤 Created Org Admin: {admin.full_name} for {org.name}")
            else:
                admin_id = existing_admin.id
            
            # Create managers for each department
            for dept in org_depts:
                manager_email = f"manager.{dept.code.lower()}@{org.name.lower().replace(' ', '')}.com"
                existing_mgr = self.db.query(User).filter(User.email == manager_email).first()
                
                if not existing_mgr:
                    manager = User(
                        full_name=f"{dept.name} Manager",
                        email=manager_email,
                        username=f"mgr_{dept.code.lower()}_{org.name[:3].lower()}",
                        employee_id=f"MGR_{org.id[:8]}_{dept.code}",
                        hashed_password=hash_password("Manager@123"),
                        role=MANAGER,
                        organization_id=org.id,
                        department_id=dept.id,
                        designation=f"{dept.name} Manager",
                        mobile_number=f"+123456789{random.randint(10,99)}",
                        joining_date=datetime.now().date() - timedelta(days=random.randint(30, 365)),
                        manager_id=admin_id,
                        is_active=True
                    )
                    self.db.add(manager)
                    self.db.flush()
                    print(f"  👔 Created Manager: {manager.full_name} for {dept.name}")
                    
                    # Update department manager
                    dept.manager_user_id = manager.id
            
            # Create regular employees
            designations = [
                "Software Engineer", "Senior Analyst", "Accountant", 
                "HR Specialist", "Marketing Executive", "Customer Support Agent",
                "Network Administrator", "Security Analyst", "Compliance Officer",
                "Data Analyst", "Project Coordinator", "Business Analyst"
            ]
            
            for i in range(10):  # 10 employees per organization
                dept = random.choice(org_depts)
                emp_email = f"employee{i+1}@{org.name.lower().replace(' ', '')}.com"
                
                existing_emp = self.db.query(User).filter(User.email == emp_email).first()
                if not existing_emp:
                    # Find a manager for this department
                    dept_manager = self.db.query(User).filter(
                        User.department_id == dept.id,
                        User.role == MANAGER
                    ).first()
                    
                    employee = User(
                        full_name=f"Employee {i+1} {org.name[:3]}",
                        email=emp_email,
                        username=f"emp_{i+1}_{org.name[:3].lower()}",
                        employee_id=f"EMP_{org.id[:8]}_{i+1:03d}",
                        hashed_password=hash_password("Employee@123"),
                        role=USER,
                        organization_id=org.id,
                        department_id=dept.id,
                        designation=random.choice(designations),
                        mobile_number=f"+123456789{random.randint(100,999)}",
                        joining_date=datetime.now().date() - timedelta(days=random.randint(1, 180)),
                        manager_id=dept_manager.id if dept_manager else admin_id,
                        is_active=True,
                        risk_score=random.uniform(0, 100),
                        total_training_completed=random.randint(0, 5)
                    )
                    self.db.add(employee)
                    print(f"  👨‍💼 Created Employee: {employee.full_name} - {employee.designation} in {dept.name}")
        
        self.db.commit()
    
    def update_counts(self, organizations):
        """Update cached counts for organizations"""
        for org in organizations:
            org.total_departments = self.db.query(Department).filter(
                Department.organization_id == org.id,
                Department.is_active == True
            ).count()
            
            org.total_users = self.db.query(User).filter(
                User.organization_id == org.id,
                User.is_active == True
            ).count()
        
        self.db.commit()
        print("📊 Updated organization statistics")

def main():
    print("🚀 Starting REAL data population...")
    print("="*50)
    
    db = SessionLocal()
    populator = RealDataPopulator(db)
    
    try:
        # 1. Create organizations
        orgs = populator.create_real_organizations()
        
        # 2. Add branches for multinational orgs
        populator.create_branches_for_multinational(orgs)
        
        # 3. Get all departments (to pass to users creation)
        all_depts = db.query(Department).all()
        
        # 4. Create departments
        populator.create_real_departments(orgs)
        
        # 5. Get updated departments
        all_depts = db.query(Department).all()
        
        # 6. Create users
        populator.create_real_users(orgs, all_depts)
        
        # 7. Update counts
        populator.update_counts(orgs)
        
        print("="*50)
        print("✅ REAL data population completed!")
        print("\n📊 Summary:")
        print(f"   - Organizations: {db.query(Organization).count()}")
        print(f"   - Branches: {db.query(Branch).count()}")
        print(f"   - Departments: {db.query(Department).count()}")
        print(f"   - Users: {db.query(User).count()}")
        
        # Show some sample data
        print("\n📋 Sample Organizations:")
        for org in db.query(Organization).limit(3).all():
            print(f"   - {org.name} ({org.sector}) - {org.total_users} users")
            
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    main()
