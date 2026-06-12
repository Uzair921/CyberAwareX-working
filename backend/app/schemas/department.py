from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class DepartmentCreate(BaseModel):
    name: str
    code: Optional[str] = None
    description: Optional[str] = None
    manager_user_id: Optional[str] = None
    manager_name: Optional[str] = None
    manager_email: Optional[str] = None
    contact_phone: Optional[str] = None
    email: Optional[str] = None
    organization_id: str

class DepartmentUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    manager_user_id: Optional[str] = None
    manager_name: Optional[str] = None
    manager_email: Optional[str] = None
    contact_phone: Optional[str] = None
    email: Optional[str] = None
    is_active: Optional[bool] = None

class DepartmentResponse(BaseModel):
    id: str
    name: str
    code: Optional[str] = None
    description: Optional[str] = None
    manager_user_id: Optional[str] = None
    manager_name: Optional[str] = None
    manager_email: Optional[str] = None
    contact_phone: Optional[str] = None
    email: Optional[str] = None
    organization_id: str
    organization_name: Optional[str] = None
    total_employees: Optional[int] = 0
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True
