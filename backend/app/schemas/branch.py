from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class BranchCreate(BaseModel):
    organization_id: str
    name: str
    code: Optional[str] = None
    country: str
    city: Optional[str] = None
    address: Optional[str] = None
    branch_email: Optional[str] = None
    branch_phone: Optional[str] = None
    timezone: Optional[str] = None
    regional_head_id: Optional[str] = None
    is_active: Optional[bool] = True

class BranchUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    branch_email: Optional[str] = None
    branch_phone: Optional[str] = None
    timezone: Optional[str] = None
    regional_head_id: Optional[str] = None
    is_active: Optional[bool] = None

class BranchResponse(BaseModel):
    id: str
    organization_id: str
    organization_name: Optional[str] = None
    name: str
    code: Optional[str] = None
    country: str
    city: Optional[str] = None
    address: Optional[str] = None
    branch_email: Optional[str] = None
    branch_phone: Optional[str] = None
    timezone: Optional[str] = None
    regional_head_id: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True
