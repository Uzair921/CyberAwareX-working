from pydantic import BaseModel, HttpUrl
from typing import Optional
from datetime import datetime

class OrganizationCreate(BaseModel):
    name: str
    legal_name: Optional[str] = None
    display_name: Optional[str] = None
    logo_url: Optional[str] = None
    description: Optional[str] = None
    entity_type: Optional[str] = "company"
    sector: Optional[str] = None
    custom_sector: Optional[str] = None
    classification_type: Optional[str] = "private"
    hq_country: Optional[str] = None
    hq_city: Optional[str] = None
    hq_address: Optional[str] = None
    is_multinational: Optional[bool] = False
    primary_email: Optional[str] = None
    secondary_email: Optional[str] = None
    primary_phone: Optional[str] = None
    mobile: Optional[str] = None
    website: Optional[str] = None
    established_year: Optional[int] = None
    is_active: Optional[bool] = True
    notes: Optional[str] = None

class OrganizationResponse(BaseModel):
    id: str
    name: str
    legal_name: Optional[str] = None
    display_name: Optional[str] = None
    sector: Optional[str] = None
    hq_country: Optional[str] = None
    hq_city: Optional[str] = None
    primary_email: Optional[str] = None
    website: Optional[str] = None
    is_active: bool
    total_branches: Optional[int] = 0
    total_departments: Optional[int] = 0
    total_users: Optional[int] = 0
    created_at: datetime
    
    class Config:
        from_attributes = True
