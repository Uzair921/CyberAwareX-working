from pydantic import BaseModel
import uuid
from app.services.audit_service import log_event
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import or_
from datetime import datetime, timedelta
from jose import jwt
import bcrypt
from app.database.database import get_db
from app.models.user import User
from app.models.password_reset import PasswordResetToken
from app.core.config import settings
from app.services.mfa_service import MFAService
from app.schemas.auth import ProfileUpdate, ChangePassword
from datetime import datetime, timezone, timedelta
import secrets

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(days=7))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user = db.query(User).filter(User.username == payload.get("sub")).first()
        return user
    except:
        return None


class ForgotPasswordIn(BaseModel):
    email: str

class ResetPasswordIn(BaseModel):
    token: str
    new_password: str

@router.post("/login")
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(
        or_(User.username == form_data.username, User.email == form_data.username)
    ).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        try:
            log_event(
                db,
                action="auth.login_failed",
                category="auth",
                severity="medium",
                message="Login failed",
                status="failure",
                details={"reason": "invalid_credentials"},
            )
        except Exception:
            pass
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    
    from app.api.v1.admin import system_settings
    if user.mfa_enabled or system_settings.get("mfa_required", False):
        temp_token = create_access_token(
            data={"sub": user.username, "user_id": user.id, "mfa_pending": True},
            expires_delta=timedelta(minutes=5)
        )
        return {"requires_mfa": True, "temp_token": temp_token, "user_id": user.id}
    
    try:

    
        log_event(

    
            db,

    
            action="auth.login",

    
            category="auth",

    
            severity="info",

    
            organization_id=str(getattr(user, "organization_id", None) or "") or None,

    
            actor_user_id=str(user.id),

    
            actor_email=getattr(user, "email", None),

    
            actor_role=getattr(user, "role", None),

    
            message="User logged in",

    
            ip_address=getattr(getattr(request, "client", None), "host", None) if "request" in dir() else None,

    
        )

    
    except Exception:

    
        pass

    
    return {
        "access_token": create_access_token(data={"sub": user.username, "user_id": user.id, "role": user.role}),
        "token_type": "bearer",
        "user": {"id": user.id, "username": user.username, "email": user.email, "full_name": user.full_name, "role": user.role}
    }

@router.post("/login/mfa")
async def login_with_mfa(temp_token: str, otp: str, db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(temp_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user = db.query(User).filter(User.id == payload.get("user_id")).first()
        if not user or not user.mfa_secret:
            raise HTTPException(status_code=400, detail="Invalid MFA session")
        
        if not MFAService.verify_otp(user.mfa_secret, otp):
            raise HTTPException(status_code=400, detail="Invalid OTP code")
        
        return {
            "access_token": create_access_token(data={"sub": user.username, "user_id": user.id, "role": user.role}),
            "token_type": "bearer",
            "user": {"id": user.id, "username": user.username, "email": user.email, "full_name": user.full_name, "role": user.role}
        }
    except:
        raise HTTPException(status_code=400, detail="Invalid MFA session")

@router.get("/me")
async def get_current_user_info(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    user = await get_current_user(token, db)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return {"id": user.id, "username": user.username, "email": user.email, "full_name": user.full_name, "role": user.role}

@router.put("/me")
async def update_my_profile(
    profile_data: ProfileUpdate,
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    """Update the current logged-in user's own profile. Available to all authenticated users."""
    current_user = await get_current_user(token, db)
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    update_data = profile_data.model_dump(exclude_unset=True)

    if "email" in update_data and update_data["email"] != current_user.email:
        existing = db.query(User).filter(User.email == update_data["email"]).first()
        if existing:
            raise HTTPException(status_code=400, detail="This email is already in use")

    for key, value in update_data.items():
        setattr(current_user, key, value)

    db.commit()
    db.refresh(current_user)
    return {"id": current_user.id, "username": current_user.username, "email": current_user.email, "full_name": current_user.full_name, "role": current_user.role}

@router.post("/change-password")
async def change_my_password(
    password_data: ChangePassword,
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    """Change the current logged-in user's own password. Requires the current password for verification."""
    current_user = await get_current_user(token, db)
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    if not verify_password(password_data.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    if len(password_data.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters long")

    current_user.hashed_password = bcrypt.hashpw(password_data.new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    db.commit()
    return {"message": "Password changed successfully"}

@router.post("/mfa/setup")
async def setup_mfa(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    secret = MFAService.generate_secret(current_user.email)
    return {"secret": secret, "qr_code": MFAService.get_qr_code(secret, current_user.email)}

@router.post("/mfa/enable")
async def enable_mfa(secret: str, otp: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    if not MFAService.verify_otp(secret, otp):
        raise HTTPException(status_code=400, detail="Invalid OTP code")
    user = db.query(User).filter(User.id == current_user.id).first()
    user.mfa_secret = secret
    user.mfa_enabled = True
    db.commit()
    return {"success": True}

@router.post("/mfa/disable")
async def disable_mfa(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    user = db.query(User).filter(User.id == current_user.id).first()
    user.mfa_secret = None
    user.mfa_enabled = False
    db.commit()
    return {"success": True}




@router.post("/forgot-password/")
def forgot_password(body: dict, db: Session = Depends(get_db)):
    """Always return ok — no email enumeration."""
    email = (body.get("email") or "").strip().lower()
    if not email:
        return {"ok": True, "message": "If the account exists, instructions were sent"}

    user = db.query(User).filter(User.email.ilike(email)).first()
    if not user:
        return {"ok": True, "message": "If the account exists, instructions were sent"}

    token = secrets.token_urlsafe(32)
    row = PasswordResetToken(
        id=str(uuid.uuid4()),
        user_id=str(user.id),
        email=user.email,
        token=token,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    db.add(row)
    db.commit()

    # Public base for reset link (frontend)
    import os
    front = (os.getenv("PUBLIC_FRONTEND_BASE") or os.getenv("FRONTEND_URL") or "http://127.0.0.1:3000").rstrip("/")
    reset_url = f"{front}/login/reset-password?token={token}"

    html = f"""
    <html><body style="font-family:sans-serif;background:#0f172a;color:#e5e7eb;padding:24px">
      <div style="max-width:480px;margin:auto;background:#1e293b;border-radius:12px;padding:24px;border:1px solid #334155">
        <h2 style="color:#3b82f6;margin:0 0 12px">Defend Core One</h2>
        <p>Password reset requested for <b>{user.email}</b>.</p>
        <p><a href="{reset_url}" style="display:inline-block;background:#3b82f6;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Reset password</a></p>
        <p style="font-size:12px;color:#94a3b8">Link expires in 1 hour. If you did not request this, ignore this email.</p>
      </div>
    </body></html>
    """
    text = f"Reset your password: {reset_url}\nExpires in 1 hour."

    try:
        from app.services.email_sender import send_email, resolve_config
        org_id = getattr(user, "organization_id", None)
        cfg = resolve_config(db, str(org_id) if org_id else None, None)
        if cfg:
            send_email(cfg, user.email, "Defend Core One — Password reset", html, text)
        else:
            print("[forgot-password] no SMTP config; link:", reset_url)
    except Exception as e:
        print("[forgot-password] email failed:", e, "link:", reset_url)

    try:
        from app.services.audit_service import log_event
        log_event(
            db,
            action="auth.forgot_password",
            category="auth",
            severity="medium",
            organization_id=str(getattr(user, "organization_id", None) or ""),
            actor_user_id=str(user.id),
            actor_email=user.email,
            message="Password reset requested",
            status="success",
            forward=True,
        )
    except Exception:
        pass

    return {"ok": True, "message": "If the account exists, instructions were sent"}

def _hash_password(plain: str) -> str:
    plain = (plain or "")[:72]
    try:
        from app.utils.security import hash_password
        return hash_password(plain)
    except Exception:
        pass
    import bcrypt
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


@router.post("/forgot-password")
@router.post("/forgot-password/")
def forgot_password(body: ForgotPasswordIn, db: Session = Depends(get_db)):
    email = (body.email or "").strip().lower()
    if not email:
        return {"ok": True, "message": "If the account exists, instructions were sent"}
    user = db.query(User).filter(User.email.ilike(email)).first()
    if not user:
        return {"ok": True, "message": "If the account exists, instructions were sent"}
    token = secrets.token_urlsafe(32)
    row = PasswordResetToken(
        id=str(uuid.uuid4()),
        user_id=str(user.id),
        email=user.email,
        token=token,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    db.add(row)
    db.commit()
    import os
    front = (os.getenv("PUBLIC_FRONTEND_BASE") or os.getenv("FRONTEND_URL") or "http://127.0.0.1:3000").rstrip("/")
    reset_url = f"{front}/login/reset-password?token={token}"
    html = f"""<html><body style="font-family:sans-serif;padding:20px">
    <h2>Defend Core One</h2>
    <p>Reset password for {user.email}</p>
    <p><a href="{reset_url}">Reset password</a></p>
    <p style="color:#666;font-size:12px">Expires in 1 hour.</p>
    </body></html>"""
    try:
        from app.services.email_sender import send_email, resolve_config
        org_id = getattr(user, "organization_id", None)
        cfg = resolve_config(db, str(org_id) if org_id else None, None)
        if cfg:
            send_email(cfg, user.email, "Defend Core One — Password reset", html, f"Reset: {reset_url}")
        else:
            print("[forgot-password] no SMTP; link:", reset_url)
    except Exception as e:
        print("[forgot-password] email failed:", e, "link:", reset_url)
    return {"ok": True, "message": "If the account exists, instructions were sent"}


@router.post("/reset-password")
@router.post("/reset-password/")
def reset_password(body: ResetPasswordIn, db: Session = Depends(get_db)):
    token = (body.token or "").strip()
    new_password = body.new_password or ""
    if not token or len(new_password) < 8:
        raise HTTPException(status_code=400, detail="Invalid token or password (min 8 characters)")
    row = db.query(PasswordResetToken).filter(PasswordResetToken.token == token).first()
    if not row or row.used_at is not None:
        raise HTTPException(status_code=400, detail="Invalid or used reset token")
    exp = row.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Reset token expired")
    user = db.query(User).filter(User.id == row.user_id).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid token")
    hashed = _hash_password(new_password)
    if hasattr(user, "hashed_password"):
        user.hashed_password = hashed
    elif hasattr(user, "password_hash"):
        user.password_hash = hashed
    else:
        user.password = hashed
    row.used_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True, "message": "Password updated. You can sign in."}

