from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import or_
from datetime import datetime, timedelta
from jose import jwt
import bcrypt
from app.database.database import get_db
from app.models.user import User
from app.core.config import settings
from app.services.mfa_service import MFAService
from app.schemas.auth import ProfileUpdate, ChangePassword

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

@router.post("/login")
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(
        or_(User.username == form_data.username, User.email == form_data.username)
    ).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    
    from app.api.v1.admin import system_settings
    if user.mfa_enabled or system_settings.get("mfa_required", False):
        temp_token = create_access_token(
            data={"sub": user.username, "user_id": user.id, "mfa_pending": True},
            expires_delta=timedelta(minutes=5)
        )
        return {"requires_mfa": True, "temp_token": temp_token, "user_id": user.id}
    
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
