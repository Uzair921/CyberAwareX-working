from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database.database import engine, Base
from app.services.scheduler import start_scheduler
from fastapi.staticfiles import StaticFiles
from app.api.v1 import auth, admin
from app.api.v1 import users as users_v1
from app.api.v1 import departments as depts_v1
from app.api.v1 import branches as branches_v1
from app.api.v1 import organization as org_v1
from app.api.v1 import templates, campaigns
from app.api.v1 import threat_intel
from app.api.v1 import threat_intel_enhanced
from app.api.v1 import feed_detail
from app.api.v1 import apt
from app.api.v1 import geo  # <--- ADD THIS LINE
from app.api.v1 import features
from app.api.v1 import invitations
from app.api.v1 import assets
from app.api.v1 import d3fend
from app.api.v1 import org_vulnerabilities
import logging
import os

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="CyberAwareX API", version="1.0.0")
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# CORS - Production ready
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://192.168.18.100:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,  # Use specific origins, not "*"
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(users_v1.router)
app.include_router(depts_v1.router)
app.include_router(branches_v1.router)
app.include_router(org_v1.router)
app.include_router(templates.router)
app.include_router(campaigns.router)
app.include_router(threat_intel.router)
app.include_router(threat_intel_enhanced.router)
app.include_router(feed_detail.router)
app.include_router(apt.router)
app.include_router(d3fend.router)
app.include_router(geo.router)  # <--- This is already there
app.include_router(features.router)
app.include_router(invitations.router)
app.include_router(assets.router)
app.include_router(org_vulnerabilities.router)

logger.info("✅ All routers registered successfully")

@app.get("/")
def root():
    return {"message": "CyberAwareX API", "status": "running", "version": "1.0.0"}

@app.get("/health")
def health():
    return {"status": "healthy", "database": "connected"}
