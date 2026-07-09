from pydantic import BaseModel


class InviteAdminRequest(BaseModel):
    email: str


class InvitationInfo(BaseModel):
    organization_name: str
    email: str
    valid: bool


class AcceptInvitation(BaseModel):
    full_name: str
    password: str
