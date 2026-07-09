"""
Feature-level access control: checks the organization_features table to see
whether the current org_admin's organization has been granted at least
`min_level` access to a given platform feature.

access_level ordering: none < view < edit
"""
from fastapi import HTTPException, Depends
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.models.feature import Feature
from app.models.organization_feature import OrganizationFeature
from app.models.user import User
from app.utils.security import get_current_active_user
from app.core.roles import SUPER_ADMIN

ACCESS_RANK = {"none": 0, "view": 1, "edit": 2}


def require_feature_access(feature_key: str, min_level: str = "edit"):
    """
    Returns a FastAPI dependency that enforces the current org_admin's organization
    has at least `min_level` access to the feature identified by `feature_key`.

    - super_admin is never subject to this check (super_admin doesn't touch org data at all,
      enforced separately by role checks).
    - If the feature isn't found in the catalog, or no assignment exists, defaults to "none"
      (fail closed) UNLESS the feature simply doesn't exist in the catalog at all, in which
      case we allow (so untracked/legacy features aren't accidentally locked out).
    """
    def dependency(
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_active_user),
    ):
        if current_user.role == SUPER_ADMIN:
            return current_user

        if not current_user.organization_id:
            raise HTTPException(status_code=403, detail="No organization linked to this account")

        feature = db.query(Feature).filter(Feature.key == feature_key).first()
        if not feature:
            # Feature not in catalog at all -- don't block on something that isn't tracked.
            return current_user

        assignment = db.query(OrganizationFeature).filter(
            OrganizationFeature.organization_id == current_user.organization_id,
            OrganizationFeature.feature_id == feature.id
        ).first()

        current_level = assignment.access_level if assignment else "none"

        if ACCESS_RANK.get(current_level, 0) < ACCESS_RANK.get(min_level, 2):
            raise HTTPException(
                status_code=403,
                detail=f"Your organization does not have '{min_level}' access to this feature"
            )

        return current_user

    return dependency
