import asyncio
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from app.database.database import get_db
from app.services.ai_insights import AIInsightsService
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/v1/dashboard", tags=["Dashboard"])

@router.get("/overview")
async def get_dashboard_overview(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get dashboard overview data"""
    try:
        org_id = current_user.organization_id
        # Remove await if AIInsightsService is not async
        insights = AIInsightsService.generate_organization_overview(org_id, db)
        return {
            "status": "success",
            "data": insights
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
