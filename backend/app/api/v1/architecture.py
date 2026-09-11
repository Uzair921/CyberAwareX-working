from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional

from app.database.database import get_db
from app.models.user import User
from app.models.architecture import ArchitectureGraph, ArchitectureProfile
from app.services.architecture_service import ArchitectureService
from app.utils.security import get_current_active_user

router = APIRouter(prefix="/api/v1/architecture", tags=["Security Architecture"])


def _org_id(user: User, body_org: Optional[str] = None, db: Session = None) -> str:
    oid = body_org or getattr(user, "organization_id", None)
    if not oid and db is not None:
        from app.models.asset import Asset
        a = db.query(Asset).first()
        if a:
            oid = a.organization_id
    if not oid:
        raise HTTPException(400, "organization_id required")
    return str(oid)


@router.post("/as-is/generate")
@router.post("/as-is/generate/")
def generate_as_is(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    organization_id: str | None = None,
):
    """Rebuild as-is architecture graph from current assets."""
    org_id = _org_id(current_user, organization_id, db)
    result = ArchitectureService.build_as_is_from_assets(
        db, org_id, created_by=str(current_user.id), save=True
    )
    return result


@router.get("/as-is")
@router.get("/as-is/")
def get_as_is(
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org_id(current_user, organization_id, db)
    row = ArchitectureService.get_latest_as_is(db, org_id)
    if not row:
        # auto-generate first time
        return ArchitectureService.build_as_is_from_assets(
            db, org_id, created_by=str(current_user.id), save=True
        )
    return {
        "id": row.id,
        "organization_id": row.organization_id,
        "kind": row.kind,
        "name": row.name,
        "version": row.version,
        "zones": row.zones_json or [],
        "nodes": row.nodes_json or [],
        "edges": row.edges_json or [],
        "meta": row.meta_json or {},
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


@router.get("/profile")
@router.get("/profile/")
def get_profile(
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org_id(current_user, organization_id, db)
    p = db.query(ArchitectureProfile).filter(ArchitectureProfile.organization_id == org_id).first()
    if not p:
        return {
            "organization_id": org_id,
            "sector": None,
            "country": None,
            "size_band": None,
            "deployment_model": None,
            "selected_frameworks": [],
            "maturity_score": None,
        }
    return {
        "organization_id": p.organization_id,
        "sector": p.sector,
        "country": p.country,
        "size_band": p.size_band,
        "deployment_model": p.deployment_model,
        "selected_frameworks": p.selected_frameworks or [],
        "maturity_score": p.maturity_score,
        "notes": p.notes,
    }


@router.put("/profile")
@router.put("/profile/")
def upsert_profile(
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    import uuid as _uuid

    org_id = _org_id(current_user, None, db)
    p = db.query(ArchitectureProfile).filter(ArchitectureProfile.organization_id == org_id).first()
    if not p:
        p = ArchitectureProfile(id=str(_uuid.uuid4()), organization_id=org_id)
        db.add(p)
    for key in ("sector", "country", "size_band", "deployment_model", "notes"):
        if key in body:
            setattr(p, key, body[key])
    if "selected_frameworks" in body:
        p.selected_frameworks = body["selected_frameworks"]
    db.commit()
    db.refresh(p)
    return {
        "organization_id": p.organization_id,
        "sector": p.sector,
        "country": p.country,
        "size_band": p.size_band,
        "deployment_model": p.deployment_model,
        "selected_frameworks": p.selected_frameworks or [],
        "maturity_score": p.maturity_score,
        "notes": p.notes,
    }


@router.put("/as-is/save")
@router.put("/as-is/save/")
def save_as_is(
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Save manually edited nodes/edges/positions for latest as-is graph."""
    import uuid as _uuid
    org_id = _org_id(current_user, body.get("organization_id"), db)
    row = ArchitectureService.get_latest_as_is(db, org_id)
    if not row:
        raise HTTPException(404, "No architecture graph — generate first")
    if "nodes" in body:
        row.nodes_json = body["nodes"]
    if "edges" in body:
        row.edges_json = body["edges"]
    if "zones" in body:
        row.zones_json = body["zones"]
    if "name" in body:
        row.name = body["name"]
    meta = dict(row.meta_json or {})
    meta["manual_edit"] = True
    meta["last_edited_by"] = str(current_user.id)
    row.meta_json = meta
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "organization_id": row.organization_id,
        "kind": row.kind,
        "name": row.name,
        "version": row.version,
        "zones": row.zones_json or [],
        "nodes": row.nodes_json or [],
        "edges": row.edges_json or [],
        "meta": row.meta_json or {},
    }

