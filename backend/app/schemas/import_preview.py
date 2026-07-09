from pydantic import BaseModel
from typing import Optional


class PreviewRow(BaseModel):
    row_number: int
    full_name: str
    email: str
    username: str
    department_name: Optional[str] = None
    department_id: Optional[str] = None
    department_status: str  # "matched" | "unmatched" | "will_create" | "none"
    is_existing_user: bool
    error: Optional[str] = None


class PreviewResponse(BaseModel):
    session_id: str
    total_rows: int
    valid_rows: int
    error_rows: int
    unmatched_departments: list[str]
    rows: list[PreviewRow]


class RowOverride(BaseModel):
    row_number: int
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    skip: bool = False


class CommitRequest(BaseModel):
    session_id: str
    default_behavior: str = "unmatched_list"  # "auto_create" | "unmatched_list" | "manual"
    overrides: list[RowOverride] = []
