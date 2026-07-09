from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import uuid
from app.database.database import get_db
from app.models.feature import Feature
from app.models.organization_feature import OrganizationFeature
from app.models.organization import Organization
from app.models.user import User
from app.utils.security import get_current_active_user
from app.core.roles import SUPER_ADMIN, ORG_ADMIN
from app.schemas.feature import FeatureResponse, OrganizationFeaturesUpdate, OrganizationFeatureResponse

router = APIRouter(prefix="/api/v1/features", tags=["Features"])


@router.get("/", response_model=list[FeatureResponse])
def list_features(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """List the master catalog of all platform features. Super admin only."""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super_admin can view the feature catalog")
    return db.query(Feature).filter(Feature.is_active == True).all()
