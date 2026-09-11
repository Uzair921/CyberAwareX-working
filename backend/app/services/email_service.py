import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.base import MIMEBase
from email import encoders
import logging
from typing import List, Optional

logger = logging.getLogger(__name__)

# Gmail SMTP Configuration
SMTP_HOST = "smtp.gmail.com"
SMTP_PORT = 587
SMTP_USER = "uzairahmedzubair921@gmail.com"  # Update this
SMTP_PASSWORD = "losx smss gfbj ugis"  # Update this (use App Password, not regular password)

class EmailService:
    
    @staticmethod
    async def send_phishing_email(
        to_email: str,
        to_name: str,
        subject: str,
        html_content: str,
        from_name: str = "IT Security",
        from_email: str = "security@company.com",
        tracking_id: str = None,
        attachment_path: str = None
    ) -> bool:
        """Send a phishing simulation email"""
        
        # Replace placeholders
        html_content = html_content.replace("{{user_name}}", to_name)
        html_content = html_content.replace("{{user_email}}", to_email)
        
        if tracking_id:
            # Add tracking pixel
            tracking_pixel = f'<img src="https://your-domain.com/track/open/{tracking_id}" width="1" height="1" />'
            html_content += tracking_pixel
        
        # Create message
        msg = MIMEMultipart()
        msg['From'] = f"{from_name} <{from_email}>"
        msg['To'] = to_email
        msg['Subject'] = subject
        
        # Attach HTML content
        msg.attach(MIMEText(html_content, 'html'))
        
        # Attach file if provided
        if attachment_path:
            with open(attachment_path, 'rb') as attachment:
                part = MIMEBase('application', 'octet-stream')
                part.set_payload(attachment.read())
                encoders.encode_base64(part)
                part.add_header('Content-Disposition', f'attachment; filename={attachment_path.split("/")[-1]}')
                msg.attach(part)
        
        try:
            # Send email via SMTP
            server = smtplib.SMTP(SMTP_HOST, SMTP_PORT)
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(msg)
            server.quit()
            
            logger.info(f"Email sent to {to_email}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to send email to {to_email}: {e}")
            return False
    
    @staticmethod
    async def send_email(to_email: str, subject: str, html_content: str, from_name: str = "Defend Core One") -> bool:
        """Send a simple, generic email (used for invitations, notifications, etc.)"""
        msg = MIMEMultipart()
        msg['From'] = f"{from_name} <{SMTP_USER}>"
        msg['To'] = to_email
        msg['Subject'] = subject
        msg.attach(MIMEText(html_content, 'html'))
        try:
            server = smtplib.SMTP(SMTP_HOST, SMTP_PORT)
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(msg)
            server.quit()
            logger.info(f"Email sent to {to_email}")
            return True
        except Exception as e:
            logger.error(f"Failed to send email to {to_email}: {e}")
            return False

    @staticmethod
    async def send_bulk_emails(campaign_id: str, recipients: List[dict]) -> dict:
        """Send bulk emails for a campaign"""
        
        results = {
            "total": len(recipients),
            "sent": 0,
            "failed": 0
        }
        
        for recipient in recipients:
            success = await EmailService.send_phishing_email(
                to_email=recipient['email'],
                to_name=recipient['name'],
                subject=recipient['subject'],
                html_content=recipient['content'],
                tracking_id=recipient.get('tracking_id')
            )
            
            if success:
                results['sent'] += 1
            else:
                results['failed'] += 1
        
        return results
