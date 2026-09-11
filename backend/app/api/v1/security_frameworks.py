import uuid
from datetime import date
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.user import User
from app.models.architecture import SecurityFramework, SecurityControl, ArchitectureProfile
from app.models.security_policy import SecurityPolicy, OrgControlStatus
from app.utils.security import get_current_active_user

router = APIRouter(prefix="/api/v1/security-frameworks", tags=["Security Frameworks"])


def _org(user: User, organization_id: Optional[str] = None) -> str:
    oid = organization_id or getattr(user, "organization_id", None)
    if not oid:
        raise HTTPException(400, "organization_id required")
    return str(oid)


@router.get("/catalog")
@router.get("/catalog/")
def list_frameworks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    rows = db.query(SecurityFramework).filter(SecurityFramework.is_active == True).all()
    out = []
    for f in rows:
        cnt = db.query(SecurityControl).filter(SecurityControl.framework_id == f.id).count()
        out.append({
            "id": f.id,
            "code": f.code,
            "name": f.name,
            "version": f.version,
            "framework_type": f.framework_type,
            "regions": f.regions or [],
            "sectors": f.sectors or [],
            "description": f.description,
            "control_count": cnt,
        })
    return {"frameworks": out}


@router.get("/catalog/{code}/controls")
def list_controls(
    code: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    organization_id: Optional[str] = None,
):
    org_id = _org(current_user, organization_id)
    fw = db.query(SecurityFramework).filter(SecurityFramework.code == code).first()
    if not fw:
        raise HTTPException(404, "Framework not found")
    controls = db.query(SecurityControl).filter(SecurityControl.framework_id == fw.id).all()
    statuses = {
        s.control_id: s
        for s in db.query(OrgControlStatus).filter(OrgControlStatus.organization_id == org_id).all()
    }
    items = []
    for c in controls:
        st = statuses.get(c.id)
        items.append({
            "id": c.id,
            "control_code": c.control_code,
            "title": c.title,
            "description": c.description,
            "architecture_impact": c.architecture_impact,
            "evidence_hooks": c.evidence_hooks or [],
            "status": st.status if st else "unknown",
            "evidence_notes": st.evidence_notes if st else None,
        })
    return {"framework": {"code": fw.code, "name": fw.name}, "controls": items}


@router.put("/controls/{control_id}/status")
def set_control_status(
    control_id: str,
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, body.get("organization_id"))
    status = (body.get("status") or "unknown").lower()
    if status not in ("pass", "fail", "partial", "unknown", "na"):
        raise HTTPException(400, "invalid status")
    row = (
        db.query(OrgControlStatus)
        .filter(OrgControlStatus.organization_id == org_id, OrgControlStatus.control_id == control_id)
        .first()
    )
    if not row:
        row = OrgControlStatus(
            id=str(uuid.uuid4()),
            organization_id=org_id,
            control_id=control_id,
        )
        db.add(row)
    row.status = status
    row.evidence_notes = body.get("evidence_notes")
    row.updated_by = str(current_user.id)
    db.commit()
    return {"control_id": control_id, "status": row.status, "evidence_notes": row.evidence_notes}


@router.get("/summary")
@router.get("/summary/")
def org_summary(
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, organization_id)
    profile = db.query(ArchitectureProfile).filter(ArchitectureProfile.organization_id == org_id).first()
    selected = (profile.selected_frameworks if profile else None) or []
    statuses = db.query(OrgControlStatus).filter(OrgControlStatus.organization_id == org_id).all()
    counts = {"pass": 0, "fail": 0, "partial": 0, "unknown": 0, "na": 0}
    for s in statuses:
        counts[s.status] = counts.get(s.status, 0) + 1
    policies = db.query(SecurityPolicy).filter(SecurityPolicy.organization_id == org_id).count()
    return {
        "organization_id": org_id,
        "selected_frameworks": selected,
        "control_status_counts": counts,
        "policies_count": policies,
        "assessed_controls": len(statuses),
    }


# ---- Policies ----
@router.get("/policies")
@router.get("/policies/")
def list_policies(
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, organization_id)
    rows = (
        db.query(SecurityPolicy)
        .filter(SecurityPolicy.organization_id == org_id)
        .order_by(SecurityPolicy.updated_at.desc().nullslast(), SecurityPolicy.created_at.desc())
        .all()
    )
    return {
        "policies": [
            {
                "id": p.id,
                "title": p.title,
                "policy_type": p.policy_type,
                "status": p.status,
                "version": p.version,
                "framework_codes": p.framework_codes or [],
                "summary": p.summary,
                "owner_name": p.owner_name,
                "review_date": p.review_date.isoformat() if p.review_date else None,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in rows
        ]
    }


@router.post("/policies")
@router.post("/policies/")
def create_policy(
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, body.get("organization_id"))
    title = (body.get("title") or "").strip()
    if not title:
        raise HTTPException(400, "title required")
    p = SecurityPolicy(
        id=str(uuid.uuid4()),
        organization_id=org_id,
        title=title,
        policy_type=body.get("policy_type") or "internal",
        status=body.get("status") or "draft",
        version=body.get("version") or "1.0",
        framework_codes=body.get("framework_codes") or [],
        summary=body.get("summary"),
        content=body.get("content"),
        owner_name=body.get("owner_name"),
        created_by=str(current_user.id),
    )
    if body.get("review_date"):
        try:
            p.review_date = date.fromisoformat(body["review_date"][:10])
        except Exception:
            pass
    db.add(p)
    db.commit()
    db.refresh(p)
    return {"id": p.id, "title": p.title, "status": p.status}


@router.put("/policies/{policy_id}")
def update_policy(
    policy_id: str,
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, body.get("organization_id"))
    p = (
        db.query(SecurityPolicy)
        .filter(SecurityPolicy.id == policy_id, SecurityPolicy.organization_id == org_id)
        .first()
    )
    if not p:
        raise HTTPException(404, "Policy not found")
    for key in ("title", "policy_type", "status", "version", "summary", "content", "owner_name"):
        if key in body:
            setattr(p, key, body[key])
    if "framework_codes" in body:
        p.framework_codes = body["framework_codes"]
    if body.get("review_date"):
        try:
            p.review_date = date.fromisoformat(str(body["review_date"])[:10])
        except Exception:
            pass
    db.commit()
    db.refresh(p)
    return {"id": p.id, "title": p.title, "status": p.status}


@router.delete("/policies/{policy_id}")
def delete_policy(
    policy_id: str,
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, organization_id)
    p = (
        db.query(SecurityPolicy)
        .filter(SecurityPolicy.id == policy_id, SecurityPolicy.organization_id == org_id)
        .first()
    )
    if not p:
        raise HTTPException(404, "Policy not found")
    db.delete(p)
    db.commit()
    return {"ok": True}


@router.post("/policies/seed-templates")
@router.post("/policies/seed-templates/")
def seed_policy_templates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Create starter policies from official-style templates if org has none."""
    import json
    from pathlib import Path as P
    org_id = _org(current_user, None)
    existing = db.query(SecurityPolicy).filter(SecurityPolicy.organization_id == org_id).count()
    if existing > 0:
        return {"created": 0, "message": "Policies already exist"}
    path = P("app/data/policy_templates.json")
    if not path.exists():
        raise HTTPException(404, "policy_templates.json missing — run seed script")
    templates = json.loads(path.read_text())
    created = 0
    for tpl in templates:
        p = SecurityPolicy(
            id=str(uuid.uuid4()),
            organization_id=org_id,
            title=tpl["title"],
            policy_type=tpl.get("policy_type") or "internal",
            status="draft",
            version="1.0",
            framework_codes=tpl.get("framework_codes") or [],
            summary=tpl.get("summary"),
            content=tpl.get("content"),
            owner_name="Information Security",
            created_by=str(current_user.id),
        )
        db.add(p)
        created += 1
    db.commit()
    return {"created": created, "message": f"Seeded {created} policy templates"}


@router.get("/policies/{policy_id}")
def get_policy(
    policy_id: str,
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, organization_id)
    p = (
        db.query(SecurityPolicy)
        .filter(SecurityPolicy.id == policy_id, SecurityPolicy.organization_id == org_id)
        .first()
    )
    if not p:
        raise HTTPException(404, "Policy not found")
    return {
        "id": p.id,
        "title": p.title,
        "policy_type": p.policy_type,
        "status": p.status,
        "version": p.version,
        "framework_codes": p.framework_codes or [],
        "summary": p.summary,
        "content": p.content,
        "owner_name": p.owner_name,
        "review_date": p.review_date.isoformat() if p.review_date else None,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }

