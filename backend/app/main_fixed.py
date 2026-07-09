from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from jose import jwt
from sqlalchemy.orm import Session
from app.database.database import engine, Base, get_db
from app.api.v1 import auth, admin, users as users_v1, departments as depts_v1, branches as branches_v1
# Import only the working organizations router
from app.api.v1.organizations import router as organizations_router
from app.core.config import settings
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

Base.metadata.create_all(bind=engine)

app = FastAPI(title="CyberAwareX API", version="1.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers - ONLY the working ones
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(users_v1.router)
app.include_router(depts_v1.router)
app.include_router(branches_v1.router)
app.include_router(organizations_router)  # Only this organizations router

logger.info("✅ All routers registered successfully")
