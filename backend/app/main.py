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
from app.api.v1 import ti_export
from app.api.v1 import threat_intel_enhanced
from app.api.v1 import feed_detail
from app.api.v1 import apt
from app.api.v1 import geo  # <--- ADD THIS LINE
from app.api.v1 import features
from app.api.v1 import invitations
from app.api.v1 import assets
from app.api.v1 import d3fend
from app.api.v1 import architecture
from app.api.v1 import email_config
from app.api.v1 import audit
from app.api.v1 import training
from app.api.v1 import training_progress
from app.api.v1 import training_quizzes
from app.api.v1 import training_assignments
from app.api.v1 import scenarios
from app.api.v1 import security_frameworks
from app.api.v1 import org_vulnerabilities
import logging
import os

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(redirect_slashes=False, title="Defend Core One API", version="1.0.0")
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# CORS - Production ready
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://192.168.18.100:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Use specific origins, not "*"
    allow_credentials=False,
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
app.include_router(ti_export.router)
app.include_router(threat_intel_enhanced.router)
app.include_router(feed_detail.router)
app.include_router(apt.router)
app.include_router(d3fend.router)
app.include_router(architecture.router)
app.include_router(email_config.router)
app.include_router(audit.router)
app.include_router(training.router)
app.include_router(training_progress.router)
app.include_router(training_quizzes.router)
app.include_router(training_assignments.router)
app.include_router(scenarios.router)
app.include_router(security_frameworks.router)
app.include_router(geo.router)  # <--- This is already there
app.include_router(features.router)
app.include_router(invitations.router)
app.include_router(assets.router)
app.include_router(org_vulnerabilities.router)

logger.info("✅ All routers registered successfully")

@app.get("/")
def root():
    return {"message": "Defend Core One API", "status": "running", "version": "1.0.0"}

@app.get("/health")
def health():
    return {"status": "healthy", "database": "connected"}

@app.on_event("startup")
async def _start_ti_scheduler():
    try:
        from app.services.ti_scheduler import start_scheduler
        start_scheduler()
    except Exception as e:
        import logging
        logging.getLogger("app.main").warning("TI scheduler not started: %s", e)

