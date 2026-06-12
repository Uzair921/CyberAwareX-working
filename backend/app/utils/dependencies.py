from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.database.database import SessionLocal
from app.models.user import User
from app.utils.jwt_handler import verify_access_token

# Token extractor (Authorization: Bearer <token>)
security = HTTPBearer()


# Database session dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Get currently logged-in user (PROTECTED ROUTE DEPENDENCY)
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):

    token = credentials.credentials

    payload = verify_access_token(token)

    # Token invalid check
    if not payload or "sub" not in payload:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    username = payload["sub"]

    # Fetch user from DB
    user = db.query(User).filter(
        User.username == username
    ).first()

    # User not found
    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    return user
