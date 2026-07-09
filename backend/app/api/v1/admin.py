from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List, Any
from app.database.database import get_db
from app.models.user import User
from app.utils.security import require_super_admin
from app.services.security_service import SecurityService

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])

# Request models
class MFARequest(BaseModel):
    enabled: bool

class SessionTimeoutRequest(BaseModel):
    minutes: int

class PasswordPolicyRequest(BaseModel):
    enabled: bool

class IPWhitelistRequest(BaseModel):
    enabled: bool
    ips: Optional[List[str]] = None

# Store settings in memory
system_settings = {
    "mfa_required": False,
    "session_timeout": 60,
    "password_policy": True,
    "ip_whitelist_enabled": False,
    "ip_whitelist": ["127.0.0.1"],
    "maintenance_mode": False,
    "email_notifications": True,
    "audit_logs": True,
    "backup_enabled": True
}

@router.get("/settings")
def get_settings(current_user: User = Depends(require_super_admin)):
    """Get all system settings"""
    return system_settings

@router.post("/settings/mfa")
def update_mfa_settings(
    request: MFARequest,
    current_user: User = Depends(require_super_admin)
):
    """Enable/disable MFA requirement"""
    global system_settings
    system_settings["mfa_required"] = request.enabled
    print(f"[AUDIT] Super Admin {current_user.username} set MFA to {request.enabled}")
    return {"success": True, "mfa_required": request.enabled}

@router.post("/settings/session-timeout")
def update_session_timeout(
    request: SessionTimeoutRequest,
    current_user: User = Depends(require_super_admin)
):
    """Update session timeout"""
    global system_settings
    if request.minutes < 5:
        raise HTTPException(status_code=400, detail="Session timeout must be at least 5 minutes")
    if request.minutes > 1440:
        raise HTTPException(status_code=400, detail="Session timeout cannot exceed 1440 minutes")
    
    system_settings["session_timeout"] = request.minutes
    print(f"[AUDIT] Super Admin {current_user.username} set session timeout to {request.minutes} minutes")
    return {"success": True, "session_timeout": request.minutes}

@router.post("/settings/password-policy")
def update_password_policy(
    request: PasswordPolicyRequest,
    current_user: User = Depends(require_super_admin)
):
    """Enable/disable strong password policy"""
    global system_settings
    system_settings["password_policy"] = request.enabled
    print(f"[AUDIT] Super Admin {current_user.username} set password policy to {request.enabled}")
    return {"success": True, "password_policy": request.enabled}

@router.post("/settings/ip-whitelist")
def update_ip_whitelist(
    request: IPWhitelistRequest,
    current_user: User = Depends(require_super_admin)
):
    """Update IP whitelist settings"""
    global system_settings
    system_settings["ip_whitelist_enabled"] = request.enabled
    if request.ips is not None:
        system_settings["ip_whitelist"] = request.ips
    print(f"[AUDIT] Super Admin {current_user.username} updated IP whitelist")
    return {
        "success": True, 
        "ip_whitelist_enabled": request.enabled, 
        "ip_whitelist": system_settings["ip_whitelist"]
    }

@router.get("/check-password")
def check_password_strength(
    password: str,
    current_user: User = Depends(require_super_admin)
):
    """Check password strength"""
    is_valid, message = SecurityService.validate_password_strength(password)
    return {"valid": is_valid, "message": message}

@router.get("/audit-logs")
def get_audit_logs(
    limit: int = 50,
    current_user: User = Depends(require_super_admin)
):
    """Get audit logs (super admin only)"""
    return {"logs": [], "total": 0}
