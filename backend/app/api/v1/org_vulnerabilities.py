from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.models.user import User
from app.models.asset import Asset
from app.utils.security import get_current_active_user  # adjust import if path differs
from app.services.org_threat_analysis_service import OrgThreatAnalysisService

router = APIRouter(prefix="/api/v1", tags=["Org Vulnerabilities"])


@router.get("/assets/{asset_id}/vulnerabilities")
def asset_vulnerabilities(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(404, "Asset not found")
    if (
        current_user.role != "super_admin"
        and asset.organization_id != current_user.organization_id
    ):
        raise HTTPException(403, "Access denied")

    matches = OrgThreatAnalysisService.match_cves_for_asset(db, asset_id)
    return {"asset_id": asset_id, "count": len(matches), "vulnerabilities": matches}


@router.get("/organizations/{org_id}/vulnerabilities")
def org_vulnerabilities(
    org_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if current_user.role != "super_admin" and current_user.organization_id != org_id:
        raise HTTPException(403, "Access denied")
    return OrgThreatAnalysisService.match_cves_for_org(db, org_id)
