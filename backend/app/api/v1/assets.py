from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
import uuid

from app.database.database import get_db
from app.models.asset import Asset
from app.models.department import Department
from app.models.user import User
from app.utils.security import get_current_active_user
from app.core.roles import ORG_ADMIN
from app.schemas.asset import AssetCreate, AssetUpdate, AssetResponse, AssetDiscoveryRequest
from app.models.asset_software import AssetSoftware
from app.schemas.asset_software import AssetSoftwareCreate, AssetSoftwareResponse
from app.services.discovery_service import run_discovery
from datetime import datetime, timezone

router = APIRouter(prefix="/api/v1/assets", tags=["Assets"])


def _require_org_admin(current_user: User):
    if current_user.role != ORG_ADMIN or not current_user.organization_id:
        raise HTTPException(status_code=403, detail="Only org_admin can manage assets")


def _enrich_asset(asset: Asset, db: Session) -> dict:
    dept_name = None
    if asset.department_id:
        dept = db.query(Department).filter(Department.id == asset.department_id).first()
        dept_name = dept.name if dept else None
    return {
        "id": asset.id,
        "organization_id": asset.organization_id,
        "department_id": asset.department_id,
        "department_name": dept_name,
        "name": asset.name,
        "asset_tag": asset.asset_tag,
        "category": asset.category,
        "asset_type": asset.asset_type,
        "status": asset.status,
        "assigned_to_name": asset.assigned_to_name,
        "serial_number": asset.serial_number,
        "vendor": asset.vendor,
        "purchase_date": asset.purchase_date,
        "purchase_cost": asset.purchase_cost,
        "warranty_expiry": asset.warranty_expiry,
        "location": asset.location,
        "notes": asset.notes,
        "ip_address": asset.ip_address,
        "hostname": asset.hostname,
        "mac_address": asset.mac_address,
        "os_name": asset.os_name,
        "os_version": asset.os_version,
        "criticality": asset.criticality,
        "exposure": asset.exposure,
        "discovery_source": asset.discovery_source,
        "last_seen": asset.last_seen,
        "created_at": asset.created_at,
        "updated_at": asset.updated_at,
    }


@router.get("/", response_model=list[AssetResponse])
def get_assets(
    search: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    department_id: Optional[str] = None,
    criticality: Optional[str] = None,
    exposure: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """List assets for the current org_admin's organization. Supports search and filters."""
    _require_org_admin(current_user)

    query = db.query(Asset).filter(Asset.organization_id == current_user.organization_id)

    if search:
        query = query.filter(
            (Asset.name.ilike(f"%{search}%")) |
            (Asset.asset_tag.ilike(f"%{search}%")) |
            (Asset.serial_number.ilike(f"%{search}%")) |
            (Asset.assigned_to_name.ilike(f"%{search}%"))
        )
    if category:
        query = query.filter(Asset.category == category)
    if status:
        query = query.filter(Asset.status == status)
    if department_id:
        query = query.filter(Asset.department_id == department_id)
    if criticality:
        query = query.filter(Asset.criticality == criticality)
    if exposure:
        query = query.filter(Asset.exposure == exposure)

    assets = query.order_by(Asset.created_at.desc()).all()
    return [_enrich_asset(a, db) for a in assets]


@router.get("/stats")
def get_asset_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get asset statistics for the current org_admin's organization."""
    _require_org_admin(current_user)

    from datetime import datetime, timedelta

    org_filter = Asset.organization_id == current_user.organization_id
    total = db.query(Asset).filter(org_filter).count()
    active = db.query(Asset).filter(org_filter, Asset.status == "active").count()
    in_repair = db.query(Asset).filter(org_filter, Asset.status == "in_repair").count()
    retired = db.query(Asset).filter(org_filter, Asset.status == "retired").count()
    lost = db.query(Asset).filter(org_filter, Asset.status == "lost").count()

    critical = db.query(Asset).filter(org_filter, Asset.criticality == "critical").count()
    high = db.query(Asset).filter(org_filter, Asset.criticality == "high").count()
    medium = db.query(Asset).filter(org_filter, Asset.criticality == "medium").count()
    low = db.query(Asset).filter(org_filter, Asset.criticality == "low").count()

    internet_facing = db.query(Asset).filter(org_filter, Asset.exposure == "internet_facing").count()
    internal = db.query(Asset).filter(org_filter, Asset.exposure == "internal").count()
    dmz = db.query(Asset).filter(org_filter, Asset.exposure == "dmz").count()

    stale_cutoff = datetime.utcnow() - timedelta(days=30)
    stale_assets = db.query(Asset).filter(
        org_filter,
        (Asset.last_seen == None) | (Asset.last_seen < stale_cutoff)
    ).count()

    return {
        "total_assets": total,
        "active": active,
        "in_repair": in_repair,
        "retired": retired,
        "lost": lost,
        "criticality": {"critical": critical, "high": high, "medium": medium, "low": low},
        "exposure": {"internet_facing": internet_facing, "internal": internal, "dmz": dmz},
        "stale_assets": stale_assets,
    }


@router.post("/", response_model=AssetResponse)
def create_asset(
    asset_data: AssetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Create a new asset, scoped to the current org_admin's organization."""
    _require_org_admin(current_user)

    if asset_data.department_id:
        dept = db.query(Department).filter(
            Department.id == asset_data.department_id,
            Department.organization_id == current_user.organization_id
        ).first()
        if not dept:
            raise HTTPException(status_code=404, detail="Department not found in your organization")

    new_asset = Asset(
        id=str(uuid.uuid4()),
        organization_id=current_user.organization_id,
        department_id=asset_data.department_id,
        name=asset_data.name,
        asset_tag=asset_data.asset_tag,
        category=asset_data.category,
        asset_type=asset_data.asset_type,
        status=asset_data.status or "active",
        assigned_to_name=asset_data.assigned_to_name,
        serial_number=asset_data.serial_number,
        vendor=asset_data.vendor,
        purchase_date=asset_data.purchase_date,
        purchase_cost=asset_data.purchase_cost,
        warranty_expiry=asset_data.warranty_expiry,
        location=asset_data.location,
        notes=asset_data.notes,
        ip_address=asset_data.ip_address,
        hostname=asset_data.hostname,
        mac_address=asset_data.mac_address,
        os_name=asset_data.os_name,
        os_version=asset_data.os_version,
        criticality=asset_data.criticality or 'medium',
        exposure=asset_data.exposure or 'internal',
        discovery_source=asset_data.discovery_source or 'manual',
        last_seen=asset_data.last_seen,
    )
    db.add(new_asset)
    db.commit()
    db.refresh(new_asset)
    return _enrich_asset(new_asset, db)


@router.get("/{asset_id}", response_model=AssetResponse)
def get_asset(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a single asset. Must belong to the current org_admin's organization."""
    _require_org_admin(current_user)

    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    if asset.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    return _enrich_asset(asset, db)


@router.put("/{asset_id}", response_model=AssetResponse)
def update_asset(
    asset_id: str,
    asset_data: AssetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Update an asset. Must belong to the current org_admin's organization."""
    _require_org_admin(current_user)

    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    if asset.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    update_data = asset_data.model_dump(exclude_unset=True)

    if "department_id" in update_data and update_data["department_id"]:
        dept = db.query(Department).filter(
            Department.id == update_data["department_id"],
            Department.organization_id == current_user.organization_id
        ).first()
        if not dept:
            raise HTTPException(status_code=404, detail="Department not found in your organization")

    for key, value in update_data.items():
        setattr(asset, key, value)

    db.commit()
    db.refresh(asset)
    return _enrich_asset(asset, db)


@router.delete("/{asset_id}")
def delete_asset(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Delete an asset. Must belong to the current org_admin's organization."""
    _require_org_admin(current_user)

    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    if asset.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    db.delete(asset)
    db.commit()
    return {"message": "Asset deleted"}


@router.post("/discover")
def discover_assets(
    payload: AssetDiscoveryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    Run an agentless network discovery scan (ping/port-scan + SNMP + SSH) over the given
    IP range and upsert results into the asset inventory for the current org_admin's organization.
    """
    _require_org_admin(current_user)

    if payload.department_id:
        dept = db.query(Department).filter(
            Department.id == payload.department_id,
            Department.organization_id == current_user.organization_id
        ).first()
        if not dept:
            raise HTTPException(status_code=404, detail="Department not found in your organization")

    try:
        discovered = run_discovery(
            payload.ip_range,
            ssh_username=payload.ssh_username,
            ssh_password=payload.ssh_password,
            snmp_community=payload.snmp_community,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    created_count = 0
    updated_count = 0
    now = datetime.now(timezone.utc)

    for item in discovered:
        existing = db.query(Asset).filter(
            Asset.organization_id == current_user.organization_id,
            Asset.ip_address == item["ip_address"]
        ).first()

        asset_type_label = {
            "windows": "Windows Host",
            "linux": "Linux Host",
            "network_device": "Network Device",
            "unknown": "Unknown Device",
        }.get(item["asset_type"], "Unknown Device")

        if existing:
            existing.last_seen = now
            existing.discovery_source = "scanner"
            if item.get("hostname"):
                existing.hostname = item["hostname"]
            if item.get("os_name"):
                existing.os_name = item["os_name"]
            if item.get("os_version"):
                existing.os_version = item["os_version"]
            if item.get("mac_address") and not existing.mac_address:
                existing.mac_address = item["mac_address"]
            if not existing.asset_type:
                existing.asset_type = asset_type_label
            updated_count += 1
        else:
            new_asset = Asset(
                id=str(uuid.uuid4()),
                organization_id=current_user.organization_id,
                department_id=payload.department_id,
                name=item.get("hostname") or item["ip_address"],
                category="Discovered",
                asset_type=asset_type_label,
                status="active",
                ip_address=item["ip_address"],
                hostname=item.get("hostname"),
                mac_address=item.get("mac_address"),
                os_name=item.get("os_name"),
                os_version=item.get("os_version"),
                criticality="medium",
                exposure="internal",
                discovery_source="scanner",
                last_seen=now,
            )
            db.add(new_asset)
            created_count += 1

    db.commit()

    return {
        "message": "Discovery scan completed",
        "hosts_found": len(discovered),
        "created": created_count,
        "updated": updated_count,
    }


@router.get("/{asset_id}/software", response_model=list[AssetSoftwareResponse])
def get_asset_software(
    asset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """List installed software for a specific asset."""
    _require_org_admin(current_user)

    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    if asset.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    return db.query(AssetSoftware).filter(AssetSoftware.asset_id == asset_id).all()


@router.post("/{asset_id}/software", response_model=AssetSoftwareResponse)
def add_asset_software(
    asset_id: str,
    payload: AssetSoftwareCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Add an installed software entry to an asset."""
    _require_org_admin(current_user)

    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    if asset.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    new_sw = AssetSoftware(
        id=str(uuid.uuid4()),
        asset_id=asset_id,
        name=payload.name,
        version=payload.version,
        vendor=payload.vendor,
    )
    db.add(new_sw)
    db.commit()
    db.refresh(new_sw)
    return new_sw


@router.delete("/{asset_id}/software/{software_id}")
def delete_asset_software(
    asset_id: str,
    software_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Remove an installed software entry from an asset."""
    _require_org_admin(current_user)

    asset = db.query(Asset).filter(Asset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    if asset.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    sw = db.query(AssetSoftware).filter(
        AssetSoftware.id == software_id, AssetSoftware.asset_id == asset_id
    ).first()
    if not sw:
        raise HTTPException(status_code=404, detail="Software entry not found")

    db.delete(sw)
    db.commit()
    return {"message": "Software entry removed"}
