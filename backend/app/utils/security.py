from datetime import datetime, timedelta
from jose import JWTError, jwt
import bcrypt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.models.user import User
from app.core.config import settings
import logging
import traceback

logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

security = HTTPBearer()

def hash_password(password: str) -> str:
    password_bytes = password.encode('utf-8')
    if len(password_bytes) > 72:
        password_bytes = password_bytes[:72]
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password_bytes, salt).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        plain_bytes = plain_password.encode('utf-8')
        if len(plain_bytes) > 72:
            plain_bytes = plain_bytes[:72]
        return bcrypt.checkpw(plain_bytes, hashed_password.encode('utf-8'))
    except Exception as e:
        logger.error(f"Password verification error: {e}")
        return False

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    logger.info(f"Token created for user: {data.get('sub')}")
    return encoded_jwt

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):
    try:
        logger.info("=== get_current_user called ===")
        
        if credentials is None:
            logger.error("No credentials provided")
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        token = credentials.credentials
        logger.info(f"Token received: {token[:50]}...")
        
        # Decode token
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            logger.info(f"Token decoded successfully")
            username = payload.get("sub")
            logger.info(f"Username from token: {username}")
        except JWTError as e:
            logger.error(f"JWT decode error: {e}")
            logger.error(traceback.format_exc())
            raise HTTPException(status_code=401, detail="Invalid token")
        
        if username is None:
            logger.error("No username in token payload")
            raise HTTPException(status_code=401, detail="Invalid token")
        
        # Get user from database
        user = db.query(User).filter(User.username == username).first()
        if user is None:
            logger.error(f"User not found in database: {username}")
            raise HTTPException(status_code=401, detail="User not found")
        
        logger.info(f"User authenticated successfully: {user.username}")
        return user
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error in get_current_user: {e}")
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=401, detail="Authentication failed")
