from datetime import datetime, timedelta
import ipaddress
import re
from typing import Optional, Tuple
from app.core.config import settings

class SecurityService:
    
    @staticmethod
    def check_mfa_status(user_id: str) -> bool:
        """Check if user has MFA enabled"""
        # In production, check database for MFA status
        return False
    
    @staticmethod
    def get_session_timeout() -> int:
        """Get session timeout in minutes"""
        # Get from database or return default
        return 60
    
    @staticmethod
    def validate_password_strength(password: str) -> Tuple[bool, str]:
        """Validate password strength"""
        if len(password) < 8:
            return False, "Password must be at least 8 characters"
        if not re.search(r'[A-Z]', password):
            return False, "Password must contain at least one uppercase letter"
        if not re.search(r'[a-z]', password):
            return False, "Password must contain at least one lowercase letter"
        if not re.search(r'\d', password):
            return False, "Password must contain at least one number"
        if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
            return False, "Password must contain at least one special character"
        return True, "Password is strong"
    
    @staticmethod
    def check_ip_whitelist(ip_address: str, organization_id: str = None) -> bool:
        """Check if IP is whitelisted"""
        # Get whitelisted IPs from database
        whitelisted_ips = ["127.0.0.1", "192.168.1.0/24"]
        
        for whitelist in whitelisted_ips:
            try:
                if '/' in whitelist:
                    network = ipaddress.ip_network(whitelist)
                    if ipaddress.ip_address(ip_address) in network:
                        return True
                else:
                    if ip_address == whitelist:
                        return True
            except:
                pass
        return False
    
    @staticmethod
    def is_session_valid(last_activity: datetime) -> bool:
        """Check if session is still valid based on timeout"""
        timeout_minutes = SecurityService.get_session_timeout()
        if not last_activity:
            return True
        expiry = last_activity + timedelta(minutes=timeout_minutes)
        return datetime.utcnow() < expiry
    
    @staticmethod
    def generate_audit_log(user_id: str, action: str, details: dict) -> None:
        """Generate audit log entry"""
        print(f"[AUDIT] User {user_id} performed {action}: {details}")
        # In production, save to database
