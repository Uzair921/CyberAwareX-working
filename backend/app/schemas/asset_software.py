from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class AssetSoftwareCreate(BaseModel):
    name: str
    version: Optional[str] = None
    vendor: Optional[str] = None


class AssetSoftwareResponse(BaseModel):
    id: str
    asset_id: str
    name: str
    version: Optional[str] = None
    vendor: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
