from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime, date

class UserCreate(BaseModel):
    full_name: str
    username: Optional[str] = None
    email: EmailStr
    employee_id: Optional[str] = None
    secondary_email: Optional[EmailStr] = None
    mobile_number: Optional[str] = None
    office_phone: Optional[str] = None
    phone_extension: Optional[str] = None
    organization_id: Optional[str] = None
    department_id: Optional[str] = None
    branch_id: Optional[str] = None
    designation: Optional[str] = None
    manager_id: Optional[str] = None
    joining_date: Optional[date] = None
    status: Optional[str] = "active"
    location: Optional[str] = None
    notes: Optional[str] = None
    tags: Optional[str] = None
    role: Optional[str] = "user"
    is_active: Optional[bool] = True
    password: Optional[str] = "Welcome@123"  # Default password

class UserResponse(BaseModel):
    id: str
    full_name: str
    username: str
    email: str
    employee_id: Optional[str] = None
    secondary_email: Optional[str] = None
    mobile_number: Optional[str] = None
    office_phone: Optional[str] = None
    phone_extension: Optional[str] = None
    organization_id: Optional[str] = None
    organization_name: Optional[str] = None
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    branch_id: Optional[str] = None
    branch_name: Optional[str] = None
    designation: Optional[str] = None
    manager_id: Optional[str] = None
    manager_name: Optional[str] = None
    joining_date: Optional[date] = None
    status: Optional[str] = None
    location: Optional[str] = None
    notes: Optional[str] = None
    tags: Optional[str] = None
    role: str
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    branch_id: Optional[str] = None
    email: Optional[EmailStr] = None
    employee_id: Optional[str] = None
    secondary_email: Optional[EmailStr] = None
    mobile_number: Optional[str] = None
    office_phone: Optional[str] = None
    phone_extension: Optional[str] = None
    department_id: Optional[str] = None
    designation: Optional[str] = None
    manager_id: Optional[str] = None
    joining_date: Optional[date] = None
    status: Optional[str] = None
    location: Optional[str] = None
    notes: Optional[str] = None
    tags: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
