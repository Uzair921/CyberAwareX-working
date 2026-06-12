from pydantic import BaseModel
from typing import Optional

class RegisterSchema(BaseModel):
    full_name: str
    email: str
    username: str
    password: str
    organization_id: Optional[str] = None
    role: Optional[str] = None

class LoginSchema(BaseModel):
    username: str
    password: str

class TokenSchema(BaseModel):
    access_token: str
    token_type: str
