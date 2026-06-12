from fastapi import FastAPI, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from jose import jwt
from sqlalchemy.orm import Session
from app.api.v1 import auth, admin, users as users_v1, departments as depts_v1, organization as org_v1, branches as branches_v1
from app.modules.organizations.router import router as org_module_router
from app.database.database import get_db
from app.models.user import User
from app.core.config import settings
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="CyberAwareX Platform", version="1.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_user_from_token(authorization: str = Header(None), db: Session = Depends(get_db)):
    if not authorization:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        scheme, token = authorization.split()
        if scheme.lower() != "bearer":
            raise HTTPException(status_code=401, detail="Invalid authentication scheme")
        
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        username = payload.get("sub")
        if not username:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = db.query(User).filter(User.username == username).first()
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except Exception as e:
        logger.error(f"Auth error: {e}")
        raise HTTPException(status_code=401, detail="Invalid token")

# Include routers
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(org_v1.router)
app.include_router(depts_v1.router)
app.include_router(users_v1.router)
app.include_router(branches_v1.router)
app.include_router(org_module_router)

@app.get("/")
def root():
    return {"message": "CyberAwareX API", "status": "running", "version": "1.0.0"}

@app.get("/health")
def health():
    return {"status": "healthy", "database": "connected"}

@app.get("/me")
def get_current_user_info(current_user = Depends(get_user_from_token)):
    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "username": current_user.username,
        "role": current_user.role
    }

# Import campaign routers
from app.api.v1 import campaigns, templates

app.include_router(campaigns.router)
app.include_router(templates.router)
