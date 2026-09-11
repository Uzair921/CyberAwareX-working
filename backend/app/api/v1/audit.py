import csv
import io
import json
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse, PlainTextResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.database.database import get_db
from app.models.user import User
from app.models.audit_event import AuditEvent, AuditSettings
from app.utils.security import get_current_active_user
from app.services.audit_service import get_or_create_settings, log_event, audit_from_request

router = APIRouter(prefix="/api/v1/audit", tags=["Audit"])


def _org(user: User) -> str:
    oid = getattr(user, "organization_id", None)
    if not oid:
        raise HTTPException(400, "organization_id required")
    return str(oid)


def _ev(e: AuditEvent) -> dict:
    return {
        "id": e.id,
        "organization_id": e.organization_id,
        "actor_user_id": e.actor_user_id,
        "actor_email": e.actor_email,
        "actor_role": e.actor_role,
        "action": e.action,
        "category": e.category,
        "severity": e.severity,
        "resource_type": e.resource_type,
        "resource_id": e.resource_id,
        "message": e.message,
        "details": e.details_json or {},
        "ip_address": e.ip_address,
        "user_agent": e.user_agent,
        "request_path": e.request_path,
        "request_method": e.request_method,
        "status": e.status,
        "created_at": e.created_at.isoformat() if e.created_at else None,
    }


@router.get("/events")
@router.get("/events/")
def list_events(
    category: Optional[str] = None,
    severity: Optional[str] = None,
    action: Optional[str] = None,
    status: Optional[str] = None,
    q: Optional[str] = None,
    days: int = Query(7, ge=1, le=365),
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org = _org(current_user)
    since = datetime.now(timezone.utc) - timedelta(days=days)
    query = db.query(AuditEvent).filter(
        AuditEvent.organization_id == org,
        AuditEvent.created_at >= since,
    )
    if category:
        query = query.filter(AuditEvent.category == category)
    if severity:
        query = query.filter(AuditEvent.severity == severity)
    if action:
        query = query.filter(AuditEvent.action.ilike(f"%{action}%"))
    if status:
        query = query.filter(AuditEvent.status == status)
    if q:
        like = f"%{q}%"
        query = query.filter(
            (AuditEvent.message.ilike(like))
            | (AuditEvent.actor_email.ilike(like))
            | (AuditEvent.action.ilike(like))
        )
    total = query.count()
    rows = query.order_by(desc(AuditEvent.created_at)).offset(offset).limit(limit).all()
    return {"total": total, "events": [_ev(r) for r in rows]}


@router.get("/events/export")
def export_events(
    format: str = Query("csv", pattern="^(csv|json)$"),
    days: int = Query(30, ge=1, le=365),
    category: Optional[str] = None,
    severity: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    request: Request = None,
):
    org = _org(current_user)
    settings = get_or_create_settings(db, org)
    if not settings.export_enabled:
        raise HTTPException(403, "Export disabled")
    since = datetime.now(timezone.utc) - timedelta(days=days)
    query = db.query(AuditEvent).filter(
        AuditEvent.organization_id == org,
        AuditEvent.created_at >= since,
    )
    if category:
        query = query.filter(AuditEvent.category == category)
    if severity:
        query = query.filter(AuditEvent.severity == severity)
    rows = query.order_by(desc(AuditEvent.created_at)).limit(10000).all()

    audit_from_request(
        db, request, current_user,
        action="audit.export",
        category="security",
        severity="low",
        message=f"Exported {len(rows)} events as {format}",
        details={"format": format, "days": days, "count": len(rows)},
    )

    if format == "json":
        body = json.dumps([_ev(r) for r in rows], indent=2)
        return StreamingResponse(
            io.BytesIO(body.encode()),
            media_type="application/json",
            headers={"Content-Disposition": f"attachment; filename=audit-{days}d.json"},
        )

    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow([
        "created_at", "severity", "category", "action", "status",
        "actor_email", "actor_role", "resource_type", "resource_id",
        "message", "ip_address", "request_method", "request_path",
    ])
    for e in rows:
        w.writerow([
            e.created_at.isoformat() if e.created_at else "",
            e.severity, e.category, e.action, e.status,
            e.actor_email, e.actor_role, e.resource_type, e.resource_id,
            e.message, e.ip_address, e.request_method, e.request_path,
        ])
    data = buf.getvalue().encode()
    return StreamingResponse(
        io.BytesIO(data),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=audit-{days}d.csv"},
    )


class SettingsUpdate(BaseModel):
    retention_days: Optional[int] = None
    export_enabled: Optional[bool] = None
    syslog_enabled: Optional[bool] = None
    syslog_host: Optional[str] = None
    syslog_port: Optional[int] = None
    syslog_protocol: Optional[str] = None
    syslog_facility: Optional[str] = None
    email_enabled: Optional[bool] = None
    email_config_id: Optional[str] = None
    email_to: Optional[str] = None
    email_min_severity: Optional[str] = None


@router.get("/settings")
@router.get("/settings/")
def get_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    s = get_or_create_settings(db, _org(current_user))
    return {
        "retention_days": s.retention_days,
        "export_enabled": s.export_enabled,
        "syslog_enabled": s.syslog_enabled,
        "syslog_host": s.syslog_host,
        "syslog_port": s.syslog_port,
        "syslog_protocol": s.syslog_protocol,
        "syslog_facility": s.syslog_facility,
        "email_enabled": s.email_enabled,
        "email_config_id": s.email_config_id,
        "email_to": s.email_to,
        "email_min_severity": s.email_min_severity,
    }


@router.put("/settings")
def update_settings(
    body: SettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    request: Request = None,
):
    org = _org(current_user)
    s = get_or_create_settings(db, org)
    data = body.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(s, k, v)
    db.commit()
    audit_from_request(
        db, request, current_user,
        action="audit.settings.update",
        category="security",
        severity="medium",
        message="Audit settings updated",
        details=data,
    )
    return get_settings(db=db, current_user=current_user)


@router.get("/summary")
def summary(
    days: int = Query(7, ge=1, le=90),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org = _org(current_user)
    since = datetime.now(timezone.utc) - timedelta(days=days)
    rows = (
        db.query(AuditEvent)
        .filter(AuditEvent.organization_id == org, AuditEvent.created_at >= since)
        .all()
    )
    by_sev = {}
    by_cat = {}
    failures = 0
    for r in rows:
        by_sev[r.severity] = by_sev.get(r.severity, 0) + 1
        by_cat[r.category] = by_cat.get(r.category, 0) + 1
        if r.status == "failure":
            failures += 1
    return {
        "total": len(rows),
        "failures": failures,
        "by_severity": by_sev,
        "by_category": by_cat,
        "days": days,
    }
