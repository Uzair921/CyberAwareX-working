from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime
from decimal import Decimal


class AssetCreate(BaseModel):
    name: str
    department_id: Optional[str] = None
    asset_tag: Optional[str] = None
    category: Optional[str] = None
    asset_type: Optional[str] = None
    status: Optional[str] = "active"
    assigned_to_name: Optional[str] = None
    serial_number: Optional[str] = None
    vendor: Optional[str] = None
    purchase_date: Optional[date] = None
    purchase_cost: Optional[Decimal] = None
    warranty_expiry: Optional[date] = None
    location: Optional[str] = None
    notes: Optional[str] = None
    ip_address: Optional[str] = None
    hostname: Optional[str] = None
    mac_address: Optional[str] = None
    os_name: Optional[str] = None
    os_version: Optional[str] = None
    criticality: Optional[str] = "medium"
    exposure: Optional[str] = "internal"
    discovery_source: Optional[str] = "manual"
    last_seen: Optional[datetime] = None


class AssetUpdate(BaseModel):
    name: Optional[str] = None
    department_id: Optional[str] = None
    asset_tag: Optional[str] = None
    category: Optional[str] = None
    asset_type: Optional[str] = None
    status: Optional[str] = None
    assigned_to_name: Optional[str] = None
    serial_number: Optional[str] = None
    vendor: Optional[str] = None
    purchase_date: Optional[date] = None
    purchase_cost: Optional[Decimal] = None
    warranty_expiry: Optional[date] = None
    location: Optional[str] = None
    notes: Optional[str] = None
    ip_address: Optional[str] = None
    hostname: Optional[str] = None
    mac_address: Optional[str] = None
    os_name: Optional[str] = None
    os_version: Optional[str] = None
    criticality: Optional[str] = None
    exposure: Optional[str] = None
    discovery_source: Optional[str] = None
    last_seen: Optional[datetime] = None


class AssetResponse(BaseModel):
    id: str
    organization_id: str
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    name: str
    asset_tag: Optional[str] = None
    category: Optional[str] = None
    asset_type: Optional[str] = None
    status: Optional[str] = None
    assigned_to_name: Optional[str] = None
    serial_number: Optional[str] = None
    vendor: Optional[str] = None
    purchase_date: Optional[date] = None
    purchase_cost: Optional[Decimal] = None
    warranty_expiry: Optional[date] = None
    location: Optional[str] = None
    notes: Optional[str] = None
    ip_address: Optional[str] = None
    hostname: Optional[str] = None
    mac_address: Optional[str] = None
    os_name: Optional[str] = None
    os_version: Optional[str] = None
    criticality: Optional[str] = None
    exposure: Optional[str] = None
    discovery_source: Optional[str] = None
    last_seen: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class AssetDiscoveryRequest(BaseModel):
    ip_range: str  # single IP, comma-separated list, or CIDR (e.g. "192.168.1.0/24")
    ssh_username: Optional[str] = None
    ssh_password: Optional[str] = None
    snmp_community: Optional[str] = "public"
    department_id: Optional[str] = None  # optionally assign all discovered assets to a department
