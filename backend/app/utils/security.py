from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.models.user import User
from app.core.config import settings
from typing import Optional
import bcrypt

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)

def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt. Single source of truth for all user creation."""
    return bcrypt.hashpw(plain_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a bcrypt hash. Single source of truth for login."""
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> Optional[User]:
    """Get current user from token"""
    if not token:
        return None
    
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            return None
        user = db.query(User).filter(User.username == username).first()
        return user
    except Exception as e:
        print(f"Error decoding token: {e}")
        return None

async def get_current_active_user(
    current_user: User = Depends(get_current_user)
) -> User:
    """Get current active user or raise 401"""
    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

def require_super_admin(current_user: User = Depends(get_current_active_user)):
    """Only Super Admin can access"""
    if current_user.role != 'super_admin':
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin access required"
        )
    return current_user

def require_org_admin_or_super(current_user: User = Depends(get_current_active_user)):
    """Organization Admin or Super Admin can access"""
    if current_user.role not in ['super_admin', 'org_admin']:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Organization admin or super admin access required"
        )
    return current_user

def check_org_access(organization_id: str, current_user: User) -> bool:
    """Check if user has access to this organization"""
    print(f"check_org_access: user_role={current_user.role}, user_org={current_user.organization_id}, target_org={organization_id}")
    
    if current_user.role == 'super_admin':
        return True
    if current_user.role == 'org_admin':
        return current_user.organization_id == organization_id
    if current_user.role == 'user':
        return current_user.organization_id == organization_id
    return False

def get_accessible_organizations(current_user: User, db: Session):
    """Get organizations accessible to user"""
    from app.models.organization import Organization
    
    print(f"get_accessible_organizations: role={current_user.role}, user_org={current_user.organization_id}")
    
    if current_user.role == 'super_admin':
        return db.query(Organization).all()
    elif current_user.role in ['org_admin', 'user']:
        if current_user.organization_id:
            return db.query(Organization).filter(
                Organization.id == current_user.organization_id
            ).all()
    return []
