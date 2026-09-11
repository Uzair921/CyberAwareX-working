import uuid
import smtplib
import ssl
from datetime import datetime, timezone
from typing import Optional
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.user import User
from app.models.email_configuration import EmailConfiguration
from app.utils.security import get_current_active_user

try:
    from app.services.audit_service import audit_from_request
except Exception:
    audit_from_request = None

router = APIRouter(prefix="/api/v1/email-config", tags=["Email Configuration"])


def _org(user: User, organization_id: Optional[str] = None) -> str:
    oid = organization_id or getattr(user, "organization_id", None)
    if not oid:
        raise HTTPException(400, "organization_id required")
    return str(oid)


def _public(row: EmailConfiguration) -> dict:
    return {
        "id": row.id,
        "organization_id": row.organization_id,
        "name": row.name,
        "from_name": row.from_name,
        "from_email": row.from_email,
        "reply_to": row.reply_to,
        "smtp_host": row.smtp_host,
        "smtp_port": row.smtp_port,
        "smtp_username": row.smtp_username,
        "has_password": bool(row.smtp_password_enc),
        "use_tls": row.use_tls,
        "use_ssl": row.use_ssl,
        "is_default": row.is_default,
        "is_active": row.is_active,
        "last_test_at": row.last_test_at.isoformat() if row.last_test_at else None,
        "last_test_status": row.last_test_status,
        "last_test_message": row.last_test_message,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def _audit(db, current_user, action, message, severity="medium", resource_id=None):
    if not audit_from_request:
        return
    try:
        audit_from_request(
            db,
            None,
            current_user,
            action=action,
            category="security",
            severity=severity,
            resource_type="email_configuration",
            resource_id=resource_id,
            message=message,
        )
    except Exception:
        pass


def _send_via(cfg: EmailConfiguration, to_email: str, subject: str, body_html: str, body_text: str = ""):
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{cfg.from_name} <{cfg.from_email}>"
    msg["To"] = to_email
    if cfg.reply_to:
        msg["Reply-To"] = cfg.reply_to
    if body_text:
        msg.attach(MIMEText(body_text, "plain"))
    msg.attach(MIMEText(body_html, "html"))
    password = cfg.smtp_password_enc or ""
    if cfg.use_ssl:
        context = ssl.create_default_context()
        with smtplib.SMTP_SSL(cfg.smtp_host, cfg.smtp_port, context=context, timeout=30) as server:
            if cfg.smtp_username:
                server.login(cfg.smtp_username, password)
            server.sendmail(cfg.from_email, [to_email], msg.as_string())
    else:
        with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=30) as server:
            if cfg.use_tls:
                server.starttls(context=ssl.create_default_context())
            if cfg.smtp_username:
                server.login(cfg.smtp_username, password)
            server.sendmail(cfg.from_email, [to_email], msg.as_string())


class EmailConfigCreate(BaseModel):
    name: str
    from_name: str
    from_email: str
    reply_to: Optional[str] = None
    smtp_host: str
    smtp_port: int = 587
    smtp_username: Optional[str] = None
    smtp_password: Optional[str] = None
    use_tls: bool = True
    use_ssl: bool = False
    is_default: bool = False
    is_active: bool = True
    organization_id: Optional[str] = None


class EmailConfigUpdate(BaseModel):
    name: Optional[str] = None
    from_name: Optional[str] = None
    from_email: Optional[str] = None
    reply_to: Optional[str] = None
    smtp_host: Optional[str] = None
    smtp_port: Optional[int] = None
    smtp_username: Optional[str] = None
    smtp_password: Optional[str] = None
    use_tls: Optional[bool] = None
    use_ssl: Optional[bool] = None
    is_default: Optional[bool] = None
    is_active: Optional[bool] = None


class TestEmailBody(BaseModel):
    to_email: str
    organization_id: Optional[str] = None


@router.get("/")
def list_configs(
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, organization_id)
    rows = (
        db.query(EmailConfiguration)
        .filter(EmailConfiguration.organization_id == org_id)
        .order_by(EmailConfiguration.is_default.desc(), EmailConfiguration.name)
        .all()
    )
    return {"configs": [_public(r) for r in rows]}


@router.post("/")
def create_config(
    body: EmailConfigCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, body.organization_id)
    if body.is_default:
        db.query(EmailConfiguration).filter(
            EmailConfiguration.organization_id == org_id
        ).update({"is_default": False})
    row = EmailConfiguration(
        id=str(uuid.uuid4()),
        organization_id=org_id,
        name=body.name.strip(),
        from_name=body.from_name.strip(),
        from_email=body.from_email.strip().lower(),
        reply_to=(body.reply_to or "").strip() or None,
        smtp_host=body.smtp_host.strip(),
        smtp_port=body.smtp_port or 587,
        smtp_username=body.smtp_username,
        smtp_password_enc=body.smtp_password,
        use_tls=body.use_tls,
        use_ssl=body.use_ssl,
        is_default=body.is_default,
        is_active=body.is_active,
        created_by=str(current_user.id),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    _audit(db, current_user, "email_config.create", f"Email config created: {row.name}", "medium", row.id)
    return _public(row)


@router.put("/{config_id}")
def update_config(
    config_id: str,
    body: EmailConfigUpdate,
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, organization_id)
    row = (
        db.query(EmailConfiguration)
        .filter(EmailConfiguration.id == config_id, EmailConfiguration.organization_id == org_id)
        .first()
    )
    if not row:
        raise HTTPException(404, "Config not found")
    data = body.model_dump(exclude_unset=True)
    pwd = data.pop("smtp_password", None)
    if body.is_default:
        db.query(EmailConfiguration).filter(
            EmailConfiguration.organization_id == org_id,
            EmailConfiguration.id != config_id,
        ).update({"is_default": False})
    for k, v in data.items():
        setattr(row, k, v)
    if pwd is not None and pwd != "":
        row.smtp_password_enc = pwd
    db.commit()
    db.refresh(row)
    _audit(db, current_user, "email_config.update", f"Email config updated: {row.name}", "medium", row.id)
    return _public(row)


@router.delete("/{config_id}")
def delete_config(
    config_id: str,
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, organization_id)
    row = (
        db.query(EmailConfiguration)
        .filter(EmailConfiguration.id == config_id, EmailConfiguration.organization_id == org_id)
        .first()
    )
    if not row:
        raise HTTPException(404, "Config not found")
    db.delete(row)
    db.commit()
    _audit(db, current_user, "email_config.delete", "Email config deleted", "high", config_id)
    return {"ok": True}


@router.post("/{config_id}/test")
def test_config(
    config_id: str,
    body: TestEmailBody,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, body.organization_id)
    row = (
        db.query(EmailConfiguration)
        .filter(EmailConfiguration.id == config_id, EmailConfiguration.organization_id == org_id)
        .first()
    )
    if not row:
        raise HTTPException(404, "Config not found")
    try:
        _send_via(
            row,
            body.to_email,
            subject="Defend Core One – SMTP test",
            body_html=(
                f"<p>Test email from <b>{row.name}</b> ({row.from_email}).</p>"
                f"<p>If you received this, SMTP is working.</p>"
            ),
            body_text=f"Test email from {row.name} ({row.from_email}).",
        )
        row.last_test_at = datetime.now(timezone.utc)
        row.last_test_status = "ok"
        row.last_test_message = f"Sent to {body.to_email}"
        db.commit()
        _audit(db, current_user, "email_config.test", "SMTP test sent", "low", config_id)
        return {"ok": True, "message": f"Test sent to {body.to_email}"}
    except Exception as e:
        row.last_test_at = datetime.now(timezone.utc)
        row.last_test_status = "failed"
        row.last_test_message = str(e)[:500]
        db.commit()
        raise HTTPException(400, f"SMTP test failed: {e}")


@router.get("/default")
def get_default(
    organization_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    org_id = _org(current_user, organization_id)
    row = (
        db.query(EmailConfiguration)
        .filter(
            EmailConfiguration.organization_id == org_id,
            EmailConfiguration.is_default == True,
            EmailConfiguration.is_active == True,
        )
        .first()
    )
    if not row:
        row = (
            db.query(EmailConfiguration)
            .filter(EmailConfiguration.organization_id == org_id, EmailConfiguration.is_active == True)
            .first()
        )
    if not row:
        raise HTTPException(404, "No email configuration")
    return _public(row)
