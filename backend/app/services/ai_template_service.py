import httpx
import json
import logging
import random
from datetime import datetime
from typing import Dict, List, Any

logger = logging.getLogger(__name__)

class AITemplateService:
    
    ATTACK_TYPES = {
        "email_phishing": {
            "name": "Email Phishing",
            "description": "Fraudulent emails pretending to be from trusted organizations",
            "difficulty": "easy",
        },
        "spear_phishing": {
            "name": "Spear Phishing",
            "description": "Targeted phishing using personalized information",
            "difficulty": "hard",
        },
        "whaling": {
            "name": "Whaling",
            "description": "Targeted phishing directed at executives",
            "difficulty": "expert",
        },
        "bec": {
            "name": "Business Email Compromise",
            "description": "Impersonating executives to request payments",
            "difficulty": "expert",
        },
        "attachment_phishing": {
            "name": "Attachment-Based Phishing",
            "description": "Malicious files sent to infect devices",
            "difficulty": "medium",
        },
        "social_media_phishing": {
            "name": "Social Media Phishing",
            "description": "Fake social media accounts impersonating brands",
            "difficulty": "easy",
        }
    }
    
    @staticmethod
    async def generate_contextual_phishing_email(
        org_data: dict, 
        attack_type: str, 
        target_role: str = None,
        custom_context: str = None
    ) -> dict:
        """Generate professional realistic phishing email based on org data"""
        
        company = org_data.get('name', 'Company')
        industry = org_data.get('sector', 'Technology')
        departments = org_data.get('departments', [])
        hq_country = org_data.get('hq_country', 'Global')
        
        # Select relevant department for targeting
        target_dept = None
        if departments and len(departments) > 0:
            target_dept = random.choice(departments)
            if isinstance(target_dept, dict):
                target_dept = target_dept.get('name', 'General')
        
        # Generate industry-specific content
        industry_context = {
            "Power and Energy": {
                "terms": ["grid stability", "power outage", "energy consumption", "smart meter", "billing cycle"],
                "urgency": "critical infrastructure",
                "sender": "Grid Control Center"
            },
            "Transportation": {
                "terms": ["fleet management", "delivery schedule", "logistics update", "route optimization", "vehicle maintenance"],
                "urgency": "supply chain disruption",
                "sender": "Logistics Department"
            },
            "IT / Software": {
                "terms": ["software update", "security patch", "API key rotation", "database migration", "code deployment"],
                "urgency": "security vulnerability",
                "sender": "DevOps Team"
            },
            "Engineering": {
                "terms": ["project milestone", "blueprint update", "equipment calibration", "safety inspection", "quality assurance"],
                "urgency": "project deadline",
                "sender": "Engineering Department"
            },
            "Cybersecurity": {
                "terms": ["threat detection", "security audit", "compliance review", "penetration test", "incident response"],
                "urgency": "security breach",
                "sender": "Security Operations Center"
            }
        }
        
        ind_ctx = industry_context.get(industry, industry_context["IT / Software"])
        
        # Generate email based on attack type
        if attack_type == "email_phishing":
            template = AITemplateService._generate_phishing_email(company, industry, ind_ctx, target_dept, hq_country)
        elif attack_type == "whaling":
            template = AITemplateService._generate_whaling_email(company, industry, ind_ctx, target_dept, hq_country)
        elif attack_type == "bec":
            template = AITemplateService._generate_bec_email(company, industry, ind_ctx, target_dept, hq_country)
        elif attack_type == "attachment_phishing":
            template = AITemplateService._generate_attachment_email(company, industry, ind_ctx, target_dept, hq_country)
        elif attack_type == "spear_phishing":
            template = AITemplateService._generate_spear_email(company, industry, ind_ctx, target_dept, hq_country, target_role)
        else:
            template = AITemplateService._generate_phishing_email(company, industry, ind_ctx, target_dept, hq_country)
        
        return {"template": template}
    
    @staticmethod
    def _generate_phishing_email(company, industry, ind_ctx, target_dept, hq_country):
        term = random.choice(ind_ctx['terms'])
        amount = random.randint(5000, 50000)
        
        return {
            "name": f"Security Alert - {company} Account Protection",
            "subject": f"⚠️ URGENT: Unusual {term.upper()} Activity Detected on Your {company} Account",
            "from_name": f"{company} Security Operations Center",
            "from_email": f"soc@{company.lower().replace(' ', '')}.com",
            "content": f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Security Alert</title>
    <style>
        body {{ font-family: 'Segoe UI', Arial, sans-serif; background: #f0f2f5; margin: 0; padding: 20px; }}
        .container {{ max-width: 650px; margin: 0 auto; background: #ffffff; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); overflow: hidden; }}
        .header {{ background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 25px; text-align: center; color: white; }}
        .header h1 {{ margin: 0; font-size: 24px; }}
        .content {{ padding: 30px; }}
        .alert-box {{ background: #fff3cd; border-left: 4px solid #ffc107; padding: 20px; margin: 20px 0; border-radius: 8px; }}
        .alert-box h3 {{ margin: 0 0 10px; color: #856404; }}
        .details {{ background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; }}
        .details table {{ width: 100%; border-collapse: collapse; }}
        .details td {{ padding: 10px; border-bottom: 1px solid #dee2e6; }}
        .details td:first-child {{ font-weight: 600; width: 40%; }}
        .button {{ display: inline-block; padding: 12px 28px; background: #dc3545; color: white; text-decoration: none; border-radius: 6px; font-weight: 600; }}
        .footer {{ background: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #6c757d; }}
        .signature {{ margin-top: 25px; padding-top: 15px; border-top: 1px solid #dee2e6; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔐 {company} Security Center</h1>
            <p>24/7 Threat Monitoring & Response</p>
        </div>
        
        <div class="content">
            <p>Dear <strong>{{{{user_name}}}}</strong>,</p>
            
            <div class="alert-box">
                <h3>⚠️ CRITICAL SECURITY ALERT</h3>
                <p>We have detected suspicious {term} activity on your {company} account that requires immediate verification.</p>
            </div>
            
            <div class="details">
                <h4>📊 Activity Details:</h4>
                <table>
                    <tr><td>🕐 Date & Time:</td><td>{datetime.now().strftime('%B %d, %Y at %I:%M %p')}</td></tr>
                    <tr><td>🌍 Location:</td><td>Unknown - {random.choice(['Karachi', 'Lahore', 'Islamabad', 'Dubai', 'Singapore'])}</td></tr>
                    <tr><td>💻 Device:</td><td>{random.choice(['Windows 11', 'MacOS', 'iOS', 'Android'])} - {random.choice(['Chrome', 'Safari', 'Firefox'])}</td></tr>
                    <tr><td>🔍 IP Address:</td><td>{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}</td></tr>
                    <tr><td>⚠️ Action:</td><td>Multiple failed {term} attempts</td></tr>
                    <tr><td>📋 Department:</td><td>{target_dept or 'All Departments'}</td></tr>
                </table>
            </div>
            
            <div style="background: #f8d7da; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <p><strong>🚨 Immediate Action Required:</strong> If this was not you, your account may be compromised.</p>
            </div>
            
            <div style="text-align: center;">
                <a href="{{{{phishing_link}}}}" class="button">🔒 VERIFY & SECURE MY ACCOUNT</a>
            </div>
            
            <div class="signature">
                <p><strong>Regards,</strong><br>
                <strong>Ahmed Raza</strong><br>
                Security Operations Manager<br>
                {company} Information Security<br>
                📞 Emergency: 1-800-{random.randint(100,999)}-{random.randint(1000,9999)}<br>
                ✉️ security@{company.lower().replace(' ', '')}.com</p>
            </div>
        </div>
        
        <div class="footer">
            <p>© {datetime.now().year} {company}. All rights reserved.<br>
            {hq_country} Headquarters | ISO 27001 Certified</p>
        </div>
    </div>
</body>
</html>""",
            "difficulty": "medium",
            "attack_type": "email_phishing",
            "attack_name": "Email Phishing",
            "predicted_ctr": random.randint(35, 65)
        }
    
    @staticmethod
    def _generate_whaling_email(company, industry, ind_ctx, target_dept, hq_country):
        term = random.choice(ind_ctx['terms'])
        amount = random.randint(50000, 500000)
        
        return {
            "name": f"Executive Authorization Required - {company}",
            "subject": f"🔴 CONFIDENTIAL: Urgent Board-Level Authorization - ${amount:,}",
            "from_name": f"Sarah Ahmed - CEO",
            "from_email": f"ceo@{company.lower().replace(' ', '')}.com",
            "content": f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Confidential - Executive Authorization</title>
    <style>
        body {{ font-family: 'Segoe UI', Arial, sans-serif; background: #f0f0f0; }}
        .container {{ max-width: 650px; margin: 20px auto; background: white; border-radius: 10px; box-shadow: 0 5px 20px rgba(0,0,0,0.2); }}
        .confidential {{ background: #dc3545; padding: 15px; text-align: center; color: white; }}
        .content {{ padding: 30px; }}
        .payment-box {{ background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #dee2e6; }}
        .amount {{ font-size: 28px; color: #dc3545; font-weight: bold; }}
        .button {{ display: inline-block; padding: 12px 25px; background: #dc3545; color: white; text-decoration: none; border-radius: 5px; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="confidential">
            <p>🔒 CONFIDENTIAL - EXECUTIVE LEVEL AUTHORIZATION 🔒</p>
        </div>
        
        <div class="content">
            <p>Dear <strong>{{{{user_name}}}}</strong>,</p>
            
            <p>I am currently in an emergency board meeting with our international partners regarding {term}. I need your immediate assistance with a critical payment.</p>
            
            <div class="payment-box">
                <h3>💼 Payment Authorization Request</h3>
                <table style="width: 100%;">
                    <tr><td><strong>Vendor:</strong></td><td>{industry} Solutions International</td></tr>
                    <tr><td><strong>Invoice:</strong></td><td>INV-{datetime.now().year}-{random.randint(10000, 99999)}</td></tr>
                    <tr><td><strong>Amount:</strong></td><td class="amount">${amount:,}.00</td></tr>
                    <tr><td><strong>Due Date:</strong></td><td style="color: #dc3545;">Today - End of Business</td></tr>
                    <tr><td><strong>Department:</strong></td><td>{target_dept or 'Finance'}</td></tr>
                </table>
            </div>
            
            <div style="background: #fff3cd; padding: 15px; margin: 20px 0;">
                <p><strong>⚠️ Instructions:</strong></p>
                <ol>
                    <li>Review the vendor contract (attached)</li>
                    <li>Click the authorization link below</li>
                    <li>Use reference code: <strong>CEO-{random.randint(10000, 99999)}</strong></li>
                </ol>
            </div>
            
            <div style="text-align: center;">
                <a href="{{{{phishing_link}}}}" class="button">✅ AUTHORIZE PAYMENT NOW</a>
            </div>
            
            <div style="margin-top: 25px;">
                <p><strong>Sarah Ahmed</strong><br>
                Chief Executive Officer<br>
                {company}<br>
                <em>Sent from my iPhone - Urgent!</em></p>
            </div>
        </div>
    </div>
</body>
</html>""",
            "difficulty": "expert",
            "attack_type": "whaling",
            "attack_name": "Whaling",
            "predicted_ctr": random.randint(45, 75)
        }
    
    @staticmethod
    def _generate_bec_email(company, industry, ind_ctx, target_dept, hq_country):
        term = random.choice(ind_ctx['terms'])
        amount = random.randint(25000, 250000)
        
        return {
            "name": f"Vendor Payment Update - {company}",
            "subject": f"IMPORTANT: Updated Banking Information - {industry} Vendor",
            "from_name": f"Finance Department",
            "from_email": f"finance@{company.lower().replace(' ', '')}.com",
            "content": f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Vendor Payment Update</title>
    <style>
        body {{ font-family: 'Segoe UI', Arial, sans-serif; }}
        .container {{ max-width: 600px; margin: 0 auto; background: white; }}
        .header {{ background: #28a745; padding: 20px; color: white; text-align: center; }}
        .content {{ padding: 30px; }}
        .attachment {{ background: #e9ecef; padding: 15px; border-radius: 5px; margin: 20px 0; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h2>📄 Accounts Payable Notification</h2>
        </div>
        
        <div class="content">
            <p>Dear <strong>{{{{user_name}}}}</strong>,</p>
            
            <p>Our vendor <strong>{industry} Logistics Solutions</strong> has updated their banking information effective immediately due to {term}.</p>
            
            <div class="attachment">
                <p><strong>📎 Attached Documents:</strong></p>
                <ul>
                    <li>Vendor_Update_Form_{random.randint(1000, 9999)}.pdf (Encrypted)</li>
                    <li>New_Bank_Authorization.pdf</li>
                    <li>W-9_Updated_Form.pdf</li>
                </ul>
            </div>
            
            <p><strong>Updated Payment Details:</strong></p>
            <table style="width: 100%; border-collapse: collapse;">
                <tr style="background: #f8f9fa;"><td style="padding: 10px;">Invoice #</td><td style="padding: 10px;">INV-{random.randint(10000, 99999)}</td></tr>
                <tr><td style="padding: 10px;">Amount Due</td><td style="padding: 10px; color: #dc3545;">${amount:,}.00</td></tr>
                <tr style="background: #f8f9fa;"><td style="padding: 10px;">Due Date</td><td style="padding: 10px;">{datetime.now().strftime('%B %d, %Y')}</td></tr>
                <tr><td style="padding: 10px;">New Bank</td><td style="padding: 10px;">****{random.randint(1000, 9999)}</td></tr>
            </table>
            
            <div style="text-align: center; margin: 25px 0;">
                <a href="{{{{phishing_link}}}}" style="display: inline-block; padding: 12px 25px; background: #28a745; color: white; text-decoration: none; border-radius: 5px;">📥 DOWNLOAD & CONFIRM</a>
            </div>
            
            <p><strong>Please confirm the following by end of day:</strong></p>
            <ul>
                <li>Download and review attached documents</li>
                <li>Update vendor banking information</li>
                <li>Process payment to new account</li>
            </ul>
            
            <p><strong>Best regards,</strong><br>
            <strong>Maria Khan</strong><br>
            Accounts Payable Manager<br>
            {company} Finance<br>
            📞 Ext: {random.randint(1000, 9999)}</p>
        </div>
    </div>
</body>
</html>""",
            "difficulty": "expert",
            "attack_type": "bec",
            "attack_name": "Business Email Compromise",
            "has_attachment": True,
            "predicted_ctr": random.randint(50, 80)
        }
    
    @staticmethod
    def _generate_attachment_email(company, industry, ind_ctx, target_dept, hq_country):
        term = random.choice(ind_ctx['terms'])
        
        return {
            "name": f"Legal Document - {company}",
            "subject": f"📎 LEGAL NOTICE: Document #{random.randint(100000, 999999)} - Immediate Action Required",
            "from_name": f"Legal & Compliance Department",
            "from_email": f"legal@{company.lower().replace(' ', '')}.com",
            "content": f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Legal Document Notification</title>
    <style>
        body {{ font-family: 'Times New Roman', serif; }}
        .container {{ max-width: 600px; margin: 0 auto; background: white; border: 1px solid #ddd; }}
        .legal-header {{ background: #343a40; padding: 20px; color: white; text-align: center; }}
        .content {{ padding: 30px; }}
        .document {{ background: #f8d7da; padding: 20px; border: 2px solid #dc3545; margin: 20px 0; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="legal-header">
            <h2>⚖️ OFFICIAL LEGAL COMMUNICATION</h2>
        </div>
        
        <div class="content">
            <p><strong>Reference No:</strong> LEG-{datetime.now().year}-{random.randint(10000, 99999)}</p>
            <p><strong>Date:</strong> {datetime.now().strftime('%B %d, %Y')}</p>
            
            <p>Dear <strong>{{{{user_name}}}}</strong>,</p>
            
            <p>Please find attached an <strong>important legal document</strong> regarding {term} that requires your immediate review and signature.</p>
            
            <div class="document">
                <p><strong>📋 Document Details:</strong></p>
                <ul>
                    <li>Document Type: Confidential Agreement</li>
                    <li>Pages: {random.randint(10, 35)} pages</li>
                    <li>File Size: {random.randint(2, 8)}.{random.randint(1, 9)} MB</li>
                    <li>Department: {target_dept or 'Legal'}</li>
                    <li>Signature Required By: <span style="color: #dc3545;">Today, 5:00 PM</span></li>
                </ul>
            </div>
            
            <div style="background: #fff3cd; padding: 15px; margin: 20px 0;">
                <p><strong>⚠️ Legal Notice:</strong> Failure to review and sign may result in:</p>
                <ul>
                    <li>Automatic penalties as per clause 12.4</li>
                    <li>Suspension of account access</li>
                    <li>Legal action may be initiated</li>
                </ul>
            </div>
            
            <div style="text-align: center;">
                <a href="{{{{phishing_link}}}}" style="display: inline-block; padding: 14px 28px; background: #dc3545; color: white; text-decoration: none;">📥 DOWNLOAD DOCUMENT</a>
            </div>
            
            <p><strong>Regards,</strong><br>
            <strong>Uzair Salaar</strong><br>
            Corporate Legal Counsel<br>
            {company} Legal Department<br>
            📞 Legal Helpline: 1-800-{random.randint(100,999)}-{random.randint(1000,9999)}</p>
        </div>
    </div>
</body>
</html>""",
            "difficulty": "medium",
            "attack_type": "attachment_phishing",
            "attack_name": "Attachment-Based Phishing",
            "has_attachment": True,
            "predicted_ctr": random.randint(30, 60)
        }
    
    @staticmethod
    def _generate_spear_email(company, industry, ind_ctx, target_dept, hq_country, target_role):
        term = random.choice(ind_ctx['terms'])
        role = target_role or random.choice(["Manager", "Executive", "Team Lead", "Director"])
        
        return {
            "name": f"Personalized HR Update - {company}",
            "subject": f"Confidential: {role} Performance Review & Benefits Update",
            "from_name": f"HR Department",
            "from_email": f"hr@{company.lower().replace(' ', '')}.com",
            "content": f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>HR Confidential Update</title>
    <style>
        body {{ font-family: 'Segoe UI', Arial, sans-serif; }}
        .container {{ max-width: 600px; margin: 0 auto; background: white; }}
        .header {{ background: #007bff; padding: 20px; color: white; text-align: center; }}
        .content {{ padding: 30px; }}
        .personal {{ background: #e7f3ff; padding: 15px; border-radius: 5px; margin: 20px 0; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h2>🏢 Human Resources - Confidential</h2>
        </div>
        
        <div class="content">
            <p>Dear <strong>{{{{user_name}}}}</strong>,</p>
            
            <div class="personal">
                <p><strong>📌 Personal Reference Information:</strong></p>
                <p>Employee ID: EMP-{random.randint(1000, 9999)}<br>
                Position: {role}<br>
                Department: {target_dept or 'General'}<br>
                {company} - {hq_country} Office</p>
            </div>
            
            <p>This is a <strong>personalized communication</strong> regarding your {role} position and the upcoming {term} updates.</p>
            
            <p><strong>Please review the attached documents:</strong></p>
            <ul>
                <li>Annual Performance Review</li>
                <li>Updated Benefits Package</li>
                <li>Department Restructuring Plan</li>
                <li>Confidential Strategic Initiatives</li>
            </ul>
            
            <div style="text-align: center;">
                <a href="{{{{phishing_link}}}}" style="display: inline-block; padding: 12px 25px; background: #007bff; color: white; text-decoration: none;">🔐 VIEW PERSONAL DOCUMENTS</a>
            </div>
            
            <p>These documents contain <strong>confidential information</strong> specifically for your role. Please review and acknowledge by the deadline.</p>
            
            <p><strong>Best regards,</strong><br>
            <strong>Ayesha Malik</strong><br>
            Senior HR Business Partner<br>
            {company} Human Resources</p>
        </div>
    </div>
</body>
</html>""",
            "difficulty": "hard",
            "attack_type": "spear_phishing",
            "attack_name": "Spear Phishing",
            "predicted_ctr": random.randint(40, 70)
        }
