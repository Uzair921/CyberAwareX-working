import uuid
from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.user import User
from app.utils.security import get_current_active_user
from app.models.training_assignment import TrainingAssignment

router = APIRouter(prefix="/api/v1/training/assignments", tags=["Training Assignments"])


class AssignIn(BaseModel):
    resource_type: str  # course | scenario | quiz
    resource_id: str
    department_id: Optional[str] = None
    user_id: Optional[str] = None
    mandatory: bool = True
    due_at: Optional[str] = None


class BulkAssignIn(BaseModel):
    department_id: Optional[str] = None
    user_ids: Optional[List[str]] = None
    course_ids: Optional[List[str]] = None
    scenario_ids: Optional[List[str]] = None
    quiz_ids: Optional[List[str]] = None
    mandatory: bool = True
    due_at: Optional[str] = None


def _org(u: User) -> Optional[str]:
    return str(u.organization_id) if getattr(u, "organization_id", None) else None


def _parse_due(s: Optional[str]):
    if not s:
        return None
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None


def _out(a: TrainingAssignment) -> dict:
    return {
        "id": a.id,
        "organization_id": a.organization_id,
        "department_id": a.department_id,
        "user_id": a.user_id,
        "resource_type": a.resource_type,
        "resource_id": a.resource_id,
        "course_id": getattr(a, "course_id", None),
        "mandatory": bool(a.mandatory) if a.mandatory is not None else True,
        "due_at": a.due_at.isoformat() if a.due_at else None,
        "assigned_by": a.assigned_by,
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }


def _make_row(
    *,
    oid: Optional[str],
    department_id: Optional[str],
    user_id: Optional[str],
    rtype: str,
    rid: str,
    mandatory: bool,
    due,
    actor_id: str,
) -> TrainingAssignment:
    # course_id only when resource is a real course (FK to training_courses)
    course_id = rid if rtype == "course" else None
    return TrainingAssignment(
        id=str(uuid.uuid4()),
        organization_id=oid,
        department_id=department_id,
        user_id=user_id,
        resource_type=rtype,
        resource_id=rid,
        mandatory=mandatory,
        due_at=due,
        assigned_by=actor_id,
        course_id=course_id,
        target_type="department" if department_id else "user",
        target_ids=[department_id or user_id or ""],
        created_by=actor_id,
    )


@router.get("")
@router.get("/")
def list_assignments(
    department_id: Optional[str] = None,
    user_id: Optional[str] = None,
    resource_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(TrainingAssignment)
    oid = _org(current_user)
    if oid:
        q = q.filter(
            (TrainingAssignment.organization_id == oid)
            | (TrainingAssignment.organization_id.is_(None))
        )
    if department_id:
        q = q.filter(TrainingAssignment.department_id == department_id)
    if user_id:
        q = q.filter(TrainingAssignment.user_id == user_id)
    if resource_type:
        q = q.filter(TrainingAssignment.resource_type == resource_type)
    rows = q.order_by(TrainingAssignment.created_at.desc()).limit(500).all()
    return {"items": [_out(r) for r in rows], "total": len(rows)}


@router.post("")
@router.post("/")
def create_assignment(
    body: AssignIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    rt = (body.resource_type or "").lower().strip()
    if rt not in ("course", "scenario", "quiz"):
        raise HTTPException(400, "resource_type must be course|scenario|quiz")
    if not body.department_id and not body.user_id:
        raise HTTPException(400, "department_id or user_id required")
    row = _make_row(
        oid=_org(current_user),
        department_id=body.department_id,
        user_id=body.user_id,
        rtype=rt,
        rid=body.resource_id,
        mandatory=body.mandatory,
        due=_parse_due(body.due_at),
        actor_id=str(current_user.id),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _out(row)


@router.post("/bulk")
@router.post("/bulk/")
def bulk_assign(
    body: BulkAssignIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if not body.department_id and not (body.user_ids or []):
        raise HTTPException(400, "department_id or user_ids required")

    due = _parse_due(body.due_at)
    oid = _org(current_user)
    actor = str(current_user.id)
    targets: List[dict] = []
    if body.department_id:
        targets.append({"department_id": body.department_id, "user_id": None})
    for uid in body.user_ids or []:
        targets.append({"department_id": None, "user_id": uid})

    packs = [
        ("course", body.course_ids or []),
        ("scenario", body.scenario_ids or []),
        ("quiz", body.quiz_ids or []),
    ]
    created = []
    for tgt in targets:
        for rtype, ids in packs:
            for rid in ids:
                row = _make_row(
                    oid=oid,
                    department_id=tgt["department_id"],
                    user_id=tgt["user_id"],
                    rtype=rtype,
                    rid=rid,
                    mandatory=body.mandatory,
                    due=due,
                    actor_id=actor,
                )
                db.add(row)
                created.append(row)
    db.commit()
    return {"created": len(created), "items": [_out(r) for r in created[:50]]}


@router.get("/mine")
@router.get("/mine/")
def my_assignments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    uid = str(current_user.id)
    dept = getattr(current_user, "department_id", None)
    clauses = [TrainingAssignment.user_id == uid]
    if dept:
        clauses.append(TrainingAssignment.department_id == str(dept))
    from sqlalchemy import or_

    q = db.query(TrainingAssignment).filter(or_(*clauses))
    oid = _org(current_user)
    if oid:
        q = q.filter(
            (TrainingAssignment.organization_id == oid)
            | (TrainingAssignment.organization_id.is_(None))
        )
    rows = q.order_by(TrainingAssignment.created_at.desc()).limit(200).all()
    return {"items": [_out(r) for r in rows], "total": len(rows)}


@router.delete("/{assignment_id}")
@router.delete("/{assignment_id}/")
def delete_assignment(
    assignment_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    row = db.query(TrainingAssignment).filter(TrainingAssignment.id == assignment_id).first()
    if not row:
        raise HTTPException(404, "Not found")
    db.delete(row)
    db.commit()
    return {"ok": True}
