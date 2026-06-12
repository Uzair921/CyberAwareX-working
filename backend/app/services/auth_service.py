from sqlalchemy.orm import Session
from app.models.user import User
from app.schemas.auth import RegisterSchema
from app.utils.security import hash_password, verify_password, create_access_token
from app.core.roles import USER

def create_user(db: Session, user_data: RegisterSchema):
    existing_email = db.query(User).filter(User.email == user_data.email).first()
    if existing_email:
        return None

    existing_username = db.query(User).filter(User.username == user_data.username).first()
    if existing_username:
        return None

    user = User(
        full_name=user_data.full_name,
        email=user_data.email,
        username=user_data.username,
        hashed_password=hash_password(user_data.password),
        organization_id=user_data.organization_id,
        role=user_data.role if user_data.role else USER
    )

    db.add(user)
    db.commit()
    db.refresh(user)
    return user

def authenticate_user(db: Session, username: str, password: str):
    user = db.query(User).filter(User.username == username).first()
    if not user:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user

def login_user(db: Session, username: str, password: str):
    user = authenticate_user(db, username, password)
    if not user:
        return None

    token = create_access_token({"sub": user.username, "role": user.role})
    return {"access_token": token, "token_type": "bearer"}
