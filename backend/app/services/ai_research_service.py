import asyncio
import random
import re
from datetime import datetime
from typing import List, Dict
import logging

logger = logging.getLogger(__name__)

class AIResearchService:
    
    @staticmethod
    async def generate_bulk_templates(org_data: dict, attack_type: str, count: int = 10) -> List[dict]:
        """Generate multiple templates"""
        
        company = org_data.get('name', 'Company')
        industry = org_data.get('sector', 'General')
        country = org_data.get('hq_country', 'Global')
        departments = org_data.get('departments', [])
        
        # Extract department names
        dept_names = []
        for dept in departments:
            if isinstance(dept, dict):
                name = dept.get('name', '')
                if name:
                    dept_names.append(name)
            elif isinstance(dept, str) and dept:
                dept_names.append(dept)
        
        if not dept_names:
            dept_names = ["Operations", "Administration", "Support"]
        
        primary_dept = random.choice(dept_names)
        domain = re.sub(r'[^a-zA-Z0-9]', '', company.lower())[:20] if company else "company"
        
        templates = []
        
        # Different scenarios based on attack type
        scenarios_map = {
            "email_phishing": [
                "Account Security Verification",
                "Unusual Login Activity",
                "Password Expiration Notice",
                "Email Authentication Required",
                "Suspicious Access Attempt"
            ],
            "whaling": [
                "Executive Payment Authorization",
                "Board Meeting Urgent Request",
                "CEO Confidential Communication",
                "Vendor Contract Approval",
                "Strategic Partnership Payment"
            ],
            "bec": [
                "Vendor Invoice Update",
                "Payment Processing Change",
                "Banking Information Update",
                "Supplier Payment Request",
                "Accounts Payable Verification"
            ],
            "attachment_phishing": [
                "Legal Document Review",
                "Contract Attachment for Signature",
                "Confidential Report Enclosed",
                "Invoice Attachment for Payment",
                "Secure Document Sharing"
            ],
            "spear_phishing": [
                "HR Benefits Update",
                "Personal Performance Review",
                "Department Restructuring Notice",
                "Confidential Project Document",
                "Role Specific Training Required"
            ]
        }
        
        scenarios = scenarios_map.get(attack_type, scenarios_map["email_phishing"])
        
        for i in range(count):
            # Select random scenario
            scenario = random.choice(scenarios)
            
            # Generate random data
            tracking_num = f"{random.choice(['TRK', 'INV', 'ORD', 'REF'])}-{random.randint(100000, 999999)}"
            amount = random.randint(25, 5000)
            reference_id = f"{company[:2].upper() if company else 'XX'}{random.randint(1000, 9999)}-{datetime.now().year}-{random.randint(10000, 99999)}"
            ip_address = f"{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}"
            
            # Subject lines
            subjects = [
                f"⚠️ URGENT: {scenario.upper()} - Immediate Action Required",
                f"🔴 CRITICAL: {scenario} - Your Account Needs Attention",
                f"📢 IMPORTANT NOTICE: {scenario} - Verify Within 24 Hours",
                f"🚨 SECURITY ALERT: {scenario} Detected on Your Account",
                f"✅ ACTION NEEDED: {scenario} - Confirm Your Information"
            ]
            
            # From names
            from_names = [
                f"{company} {primary_dept}",
                f"{company} Security Center",
                f"{company} Support Team",
                f"{company} Verification Center",
                f"{company} IT Department"
            ]
            
            # Generate email content
            content = AIResearchService._generate_email_content(
                company, industry, country, primary_dept, domain,
                scenario, tracking_num, amount, reference_id, ip_address, attack_type
            )
            
            template = {
                "name": f"{scenario} - {company}",
                "subject": random.choice(subjects),
                "from_name": random.choice(from_names),
                "from_email": f"{primary_dept.lower().replace(' ', '')}@{domain}.com",
                "content": content,
                "difficulty": random.choice(["Easy", "Medium", "Hard"]),
                "attack_type": attack_type,
                "predicted_ctr": random.randint(35, 85)
            }
            templates.append(template)
        
        return templates
    
    @staticmethod
    def _generate_email_content(company, industry, country, department, domain, scenario, tracking_num, amount, reference_id, ip_address, attack_type):
        """Generate email HTML content"""
        
        current_time = datetime.now().strftime('%B %d, %Y at %I:%M %p')
        support_phone = f"+92 {random.randint(300, 399)} {random.randint(1111111, 9999999)}"
        support_email = f"support@{domain}.com"
        
        if attack_type == "whaling":
            button_text = "APPROVE PAYMENT"
            action_text = "authorize this payment"
        elif attack_type == "bec":
            button_text = "REVIEW INVOICE"
            action_text = "review the updated invoice"
        elif attack_type == "attachment_phishing":
            button_text = "DOWNLOAD DOCUMENT"
            action_text = "download the attached document"
        elif attack_type == "spear_phishing":
            button_text = "VIEW DOCUMENTS"
            action_text = "view your personal documents"
        else:
            button_text = "VERIFY ACCOUNT"
            action_text = "verify your account"
        
        return f"""<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>{scenario}</title>
<style>
    body {{ font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; background: #f0f2f5; margin: 0; padding: 20px; }}
    .container {{ max-width: 650px; margin: 0 auto; background: white; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); overflow: hidden; }}
    .header {{ background: linear-gradient(135deg, #1a237e 0%, #0d47a1 100%); padding: 25px; text-align: center; color: white; }}
    .header h1 {{ margin: 0; font-size: 24px; }}
    .content {{ padding: 30px; }}
    .alert-box {{ background: #fff3e0; border-left: 4px solid #ff9800; padding: 20px; margin: 20px 0; border-radius: 8px; }}
    .details {{ background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0; }}
    .details table {{ width: 100%; border-collapse: collapse; }}
    .details td {{ padding: 10px; border-bottom: 1px solid #e0e0e0; }}
    .button {{ display: inline-block; padding: 12px 28px; background: #dc3545; color: white; text-decoration: none; border-radius: 6px; font-weight: 600; }}
    .footer {{ background: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #757575; }}
</style>
</head>
<body>
<div class="container">
    <div class="header">
        <h1>🔐 {company} {department}</h1>
        <p>{industry} • {country}</p>
    </div>
    <div class="content">
        <p>Dear <strong>{{{{user_name}}}}</strong>,</p>
        
        <div class="alert-box">
            <h3>⚠️ {scenario}</h3>
            <p>We have detected important activity that requires your immediate attention. Please {action_text} to ensure uninterrupted service.</p>
        </div>
        
        <div class="details">
            <h4>📋 Reference Information:</h4>
            <table>
                <tr><td style="background:#e8eaf6;"><strong>Reference ID:</strong></td><td>{reference_id}</td></tr>
                <tr><td style="background:#e8eaf6;"><strong>Date & Time:</strong></td><td>{current_time}</td></tr>
                <tr><td style="background:#e8eaf6;"><strong>IP Address:</strong></td><td>{ip_address}</td></tr>
                <tr><td style="background:#e8eaf6;"><strong>Tracking #:</strong></td><td>{tracking_num}</td></tr>
                <tr><td style="background:#e8eaf6;"><strong>Department:</strong></td><td>{department}</td></tr>
                <tr><td style="background:#e8eaf6;"><strong>Amount:</strong><td>${amount:,.2f}</td></tr>
            </table>
        </div>
        
        <p><strong>Why is this important?</strong></p>
        <p>This is a standard security measure to protect your {company} account and ensure compliance with our security policies.</p>
        
        <div style="text-align: center; margin: 30px 0;">
            <a href="{{{{phishing_link}}}}" class="button">🔒 {button_text}</a>
        </div>
        
        <p><strong>What happens if you ignore this?</strong></p>
        <ul>
            <li>Temporary account suspension within 24-48 hours</li>
            <li>Limited access to {company} resources</li>
            <li>Additional verification required for future access</li>
        </ul>
        
        <div style="margin-top: 30px; padding-top: 15px; border-top: 1px solid #e0e0e0;">
            <p><strong>Need Help?</strong><br>
            📞 {support_phone}<br>
            ✉️ {support_email}</p>
            <p><strong>{company} Support Team</strong></p>
        </div>
    </div>
    <div class="footer">
        <p>© {datetime.now().year} {company}. All rights reserved.</p>
    </div>
</div>
</body>
</html>"""
