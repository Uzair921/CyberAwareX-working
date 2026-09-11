"""Central audit logging + optional syslog / email forward."""
import uuid
import json
import socket
import logging
from datetime import datetime, timezone, timedelta
from typing import Any, Optional, Dict
from sqlalchemy.orm import Session

from app.models.audit_event import AuditEvent, AuditSettings

logger = logging.getLogger("audit")

SEVERITY_RANK = {"info": 0, "low": 1, "medium": 2, "high": 3, "critical": 4}

# RFC 5424-ish facility map
FACILITY = {"kern": 0, "user": 1, "mail": 2, "daemon": 3, "auth": 4, "syslog": 5, "local0": 16}


def _syslog_pri(facility: str, severity: str) -> int:
    fac = FACILITY.get((facility or "auth").lower(), 4)
    # syslog severity: 0 emerg … 6 info, 7 debug
    sev_map = {"critical": 2, "high": 3, "medium": 4, "low": 5, "info": 6}
    return fac * 8 + sev_map.get((severity or "info").lower(), 6)


def forward_syslog(settings: AuditSettings, event: AuditEvent) -> None:
    if not settings.syslog_enabled or not settings.syslog_host:
        return
    host = settings.syslog_host
    port = settings.syslog_port or 514
    proto = (settings.syslog_protocol or "udp").lower()
    pri = _syslog_pri(settings.syslog_facility or "auth", event.severity)
    ts = (event.created_at or datetime.now(timezone.utc)).strftime("%Y-%m-%dT%H:%M:%SZ")
    payload = {
        "action": event.action,
        "category": event.category,
        "severity": event.severity,
        "actor": event.actor_email,
        "org": event.organization_id,
        "resource": f"{event.resource_type}:{event.resource_id}" if event.resource_type else None,
        "message": event.message,
        "ip": event.ip_address,
        "status": event.status,
        "details": event.details_json or {},
    }
    msg = f"<{pri}>1 {ts} cyberawarex audit - - - {json.dumps(payload, default=str)}"
    data = msg.encode("utf-8", errors="replace")
    try:
        if proto == "tcp":
            with socket.create_connection((host, port), timeout=5) as s:
                s.sendall(data + b"\n")
        else:
            sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            sock.settimeout(3)
            sock.sendto(data, (host, port))
            sock.close()
    except Exception as e:
        logger.warning("syslog forward failed: %s", e)


def forward_email(db: Session, settings: AuditSettings, event: AuditEvent) -> None:
    if not settings.email_enabled or not settings.email_to:
        return
    min_s = SEVERITY_RANK.get((settings.email_min_severity or "high").lower(), 3)
    if SEVERITY_RANK.get((event.severity or "info").lower(), 0) < min_s:
        return
    try:
        from app.services.email_sender import send_email, resolve_config
        cfg = resolve_config(db, str(settings.organization_id), settings.email_config_id)
        recipients = [x.strip() for x in settings.email_to.split(",") if x.strip()]
        subject = f"[Defend Core One Audit] {event.severity.upper()} {event.action}"
        body = f"""
        <p><b>Action:</b> {event.action}</p>
        <p><b>Category:</b> {event.category} · <b>Severity:</b> {event.severity}</p>
        <p><b>Actor:</b> {event.actor_email or event.actor_user_id or 'system'}</p>
        <p><b>Message:</b> {event.message or '-'}</p>
        <p><b>IP:</b> {event.ip_address or '-'} · <b>Status:</b> {event.status}</p>
        <pre style="background:#111;color:#eee;padding:8px;font-size:11px">{json.dumps(event.details_json or {}, indent=2, default=str)}</pre>
        """
        for to in recipients:
            try:
                send_email(cfg, to, subject, body, f"{event.action}: {event.message}")
            except Exception as e:
                logger.warning("audit email to %s failed: %s", to, e)
    except Exception as e:
        logger.warning("audit email forward failed: %s", e)


def get_or_create_settings(db: Session, organization_id: str) -> AuditSettings:
    row = db.query(AuditSettings).filter(AuditSettings.organization_id == organization_id).first()
    if row:
        return row
    row = AuditSettings(id=str(uuid.uuid4()), organization_id=organization_id)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def log_event(
    db: Session,
    *,
    action: str,
    category: str,
    severity: str = "info",
    organization_id: Optional[str] = None,
    actor_user_id: Optional[str] = None,
    actor_email: Optional[str] = None,
    actor_role: Optional[str] = None,
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    message: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    request_path: Optional[str] = None,
    request_method: Optional[str] = None,
    status: str = "success",
    forward: bool = True,
) -> AuditEvent:
    ev = AuditEvent(
        id=str(uuid.uuid4()),
        organization_id=organization_id,
        actor_user_id=actor_user_id,
        actor_email=actor_email,
        actor_role=actor_role,
        action=action,
        category=category,
        severity=(severity or "info").lower(),
        resource_type=resource_type,
        resource_id=resource_id,
        message=message,
        details_json=details or {},
        ip_address=ip_address,
        user_agent=user_agent,
        request_path=request_path,
        request_method=request_method,
        status=status,
    )
    db.add(ev)
    try:
        db.commit()
        db.refresh(ev)
    except Exception:
        db.rollback()
        raise

    if forward and organization_id:
        try:
            settings = get_or_create_settings(db, organization_id)
            forward_syslog(settings, ev)
            if SEVERITY_RANK.get(ev.severity, 0) >= SEVERITY_RANK.get(
                (settings.email_min_severity or "high").lower(), 3
            ):
                forward_email(db, settings, ev)
        except Exception as e:
            logger.warning("audit forward error: %s", e)
    return ev


def audit_from_request(
    db: Session,
    request,
    user,
    *,
    action: str,
    category: str,
    severity: str = "info",
    resource_type: str = None,
    resource_id: str = None,
    message: str = None,
    details: dict = None,
    status: str = "success",
):
    org = getattr(user, "organization_id", None) if user else None
    return log_event(
        db,
        action=action,
        category=category,
        severity=severity,
        organization_id=str(org) if org else None,
        actor_user_id=str(user.id) if user else None,
        actor_email=getattr(user, "email", None) if user else None,
        actor_role=getattr(user, "role", None) if user else None,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id else None,
        message=message,
        details=details,
        ip_address=request.client.host if request and request.client else None,
        user_agent=request.headers.get("user-agent") if request else None,
        request_path=str(request.url.path) if request else None,
        request_method=request.method if request else None,
        status=status,
    )
