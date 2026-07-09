from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class FeatureResponse(BaseModel):
    id: str
    key: str
    name: str
    description: Optional[str] = None
    category: Optional[str] = None
    is_active: bool

    class Config:
        from_attributes = True


class OrganizationFeatureAssignment(BaseModel):
    """A single feature assignment as submitted by the client when updating an organization's features."""
    feature_id: str
    access_level: str  # "none" | "view" | "edit"
    usage_limit: Optional[int] = None
    usage_period: Optional[str] = None
    expires_at: Optional[datetime] = None


class OrganizationFeaturesUpdate(BaseModel):
    """Bulk update payload: the full list of feature assignments for an organization."""
    assignments: list[OrganizationFeatureAssignment]


class OrganizationFeatureResponse(BaseModel):
    feature_id: str
    feature_key: str
    feature_name: str
    feature_category: Optional[str] = None
    access_level: str
    usage_limit: Optional[int] = None
    usage_period: Optional[str] = None
    usage_count: int
    expires_at: Optional[datetime] = None
