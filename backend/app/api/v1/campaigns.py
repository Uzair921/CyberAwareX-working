from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import Response
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List, Any
from datetime import datetime, timezone
import uuid
import secrets
import re

from app.database.database import get_db
from app.models.campaign import Campaign
from app.models.campaign_recipient import CampaignRecipient
from app.models.user import User
from app.models.department import Department
from app.utils.security import get_current_active_user
from app.services.audit_service import audit_from_request
from app.services.email_sender import send_email, resolve_config
try:
    from app.models.email_configuration import EmailConfiguration
except Exception:
    EmailConfiguration = None

try:
    from app.models.email_template import EmailTemplate
except Exception:
    EmailTemplate = None

try:
    from app.models.campaign_event import CampaignEvent
except Exception:
    CampaignEvent = None

router = APIRouter(prefix="/api/v1/campaigns", tags=["Phishing Campaigns"])


def _now():
    return datetime.now(timezone.utc)


def _campaign_dict(c: Campaign, extra: dict = None) -> dict:
    d = {
        "id": c.id,
        "name": c.name,
        "description": c.description,
        "status": c.status.value if hasattr(c.status, "value") else str(c.status),
        "template_id": getattr(c, "template_id", None),
        "scheduled_at": c.scheduled_at.isoformat() if c.scheduled_at else None,
        "launched_at": c.launched_at.isoformat() if getattr(c, "launched_at", None) else None,
        "completed_at": c.completed_at.isoformat() if getattr(c, "completed_at", None) else None,
        "total_recipients": c.total_recipients or 0,
        "sent_count": c.sent_count or 0,
        "opened_count": c.opened_count or 0,
        "clicked_count": c.clicked_count or 0,
        "reported_count": getattr(c, "reported_count", 0) or 0,
        "ignored_count": getattr(c, "ignored_count", 0) or 0,
        "target_departments": getattr(c, "target_departments", None) or [],
        "target_user_ids": getattr(c, "target_user_ids", None) or [],
        "organization_id": getattr(c, "organization_id", None),
        "created_by": c.created_by,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }
    if extra:
        d.update(extra)
    # rates
    sent = d["sent_count"] or 0
    d["open_rate"] = round(100.0 * d["opened_count"] / sent, 1) if sent else 0
    d["click_rate"] = round(100.0 * d["clicked_count"] / sent, 1) if sent else 0
    d["report_rate"] = round(100.0 * d["reported_count"] / sent, 1) if sent else 0
    return d


def _resolve_targets(db: Session, org_id: Optional[str], dept_ids: List[str], user_ids: List[str]) -> List[User]:
    q = db.query(User)
    if org_id and hasattr(User, "organization_id"):
        q = q.filter(User.organization_id == org_id)
    users_map = {}
    if dept_ids:
        dq = q.filter(User.department_id.in_(dept_ids))
        for u in dq.all():
            users_map[u.id] = u
    if user_ids:
        uq = db.query(User).filter(User.id.in_(user_ids))
        for u in uq.all():
            users_map[u.id] = u
    if not dept_ids and not user_ids:
        # safety: do not target everyone unless explicitly requested via flag later
        return []
    return list(users_map.values())


def _log_event(db: Session, campaign_id: str, user_id: str, event_type: str, recipient_id: str = None, request: Request = None, extra: dict = None):
    if CampaignEvent is None:
        return
    try:
        ev = CampaignEvent(
            id=str(uuid.uuid4()),
            campaign_id=campaign_id,
            user_id=user_id,
            event_type=event_type,
            ip_address=request.client.host if request and request.client else None,
            user_agent=request.headers.get("user-agent") if request else None,
            extra_data=extra or {},
        )
        if hasattr(ev, "recipient_id") and recipient_id:
            ev.recipient_id = recipient_id
        db.add(ev)
    except Exception:
        pass


def _recalc_campaign_counts(db: Session, campaign: Campaign):
    rows = db.query(CampaignRecipient).filter(CampaignRecipient.campaign_id == campaign.id).all()
    campaign.total_recipients = len(rows)
    campaign.sent_count = sum(1 for r in rows if r.status in ("sent", "opened", "clicked", "reported"))
    campaign.opened_count = sum(1 for r in rows if r.opened_at is not None or r.status in ("opened", "clicked", "reported"))
    campaign.clicked_count = sum(1 for r in rows if r.clicked_at is not None or r.status in ("clicked", "reported"))
    campaign.reported_count = sum(1 for r in rows if r.reported_at is not None or r.status == "reported")
    # ignored ≈ sent but never opened/clicked/reported
    campaign.ignored_count = sum(
        1
        for r in rows
        if r.status == "sent" and not r.opened_at and not r.clicked_at and not r.reported_at
    )


# ─── List / Stats (stats BEFORE {id} routes) ─────────────────────────────────

@router.get("/stats/summary")
def campaign_stats_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(Campaign)
    if getattr(current_user, "organization_id", None) and hasattr(Campaign, "organization_id"):
        q = q.filter(
            (Campaign.organization_id == current_user.organization_id)
            | (Campaign.organization_id.is_(None))
        )
    campaigns = q.all()

    def st(c):
        return c.status.value if hasattr(c.status, "value") else str(c.status)

    return {
        "total": len(campaigns),
        "draft": sum(1 for c in campaigns if st(c) == "draft"),
        "scheduled": sum(1 for c in campaigns if st(c) == "scheduled"),
        "in_progress": sum(1 for c in campaigns if st(c) in ("in_progress", "active")),
        "completed": sum(1 for c in campaigns if st(c) == "completed"),
        "paused": sum(1 for c in campaigns if st(c) == "paused"),
        "total_sent": sum(c.sent_count or 0 for c in campaigns),
        "total_opened": sum(c.opened_count or 0 for c in campaigns),
        "total_clicked": sum(c.clicked_count or 0 for c in campaigns),
        "total_reported": sum(getattr(c, "reported_count", 0) or 0 for c in campaigns),
    }


@router.get("/")
def list_campaigns(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(Campaign).order_by(Campaign.created_at.desc())
    if status:
        q = q.filter(Campaign.status == status)
    if getattr(current_user, "organization_id", None) and hasattr(Campaign, "organization_id"):
        q = q.filter(
            (Campaign.organization_id == current_user.organization_id)
            | (Campaign.organization_id.is_(None))
        )
    total = q.count()
    rows = q.offset(skip).limit(limit).all()
    return {"campaigns": [_campaign_dict(c) for c in rows], "total": total}


@router.post("/")
def create_campaign(
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    name = (body.get("name") or "").strip()
    if not name:
        raise HTTPException(400, "name is required")

    status = body.get("status") or "draft"
    scheduled_at = None
    if body.get("scheduled_at"):
        try:
            scheduled_at = datetime.fromisoformat(body["scheduled_at"].replace("Z", "+00:00"))
            status = "scheduled"
        except Exception:
            raise HTTPException(400, "invalid scheduled_at")

    dept_ids = body.get("target_departments") or body.get("department_ids") or []
    user_ids = body.get("target_user_ids") or body.get("user_ids") or []

    c = Campaign(
        id=str(uuid.uuid4()),
        name=name,
        description=body.get("description") or "",
        template_id=body.get("template_id"),
        status=status,
        scheduled_at=scheduled_at,
        created_by=current_user.id,
    )
    if hasattr(c, "organization_id"):
        c.organization_id = body.get("organization_id") or getattr(current_user, "organization_id", None)
    if hasattr(c, "target_departments"):
        c.target_departments = dept_ids
    if hasattr(c, "target_user_ids"):
        c.target_user_ids = user_ids

    if body.get("email_config_id"):
        c.email_config_id = body.get("email_config_id")
    db.add(c)
    db.flush()

    # materialize recipients
    org_id = getattr(c, "organization_id", None) or getattr(current_user, "organization_id", None)
    targets = _resolve_targets(db, org_id, dept_ids, user_ids)
    for u in targets:
        email = getattr(u, "email", None) or ""
        r = CampaignRecipient(
            id=str(uuid.uuid4()),
            campaign_id=c.id,
            user_id=u.id,
            email=email,
            full_name=getattr(u, "full_name", None) or getattr(u, "username", None),
            department_id=getattr(u, "department_id", None),
            status="pending",
            tracking_token=secrets.token_urlsafe(24),
        )
        db.add(r)
    c.total_recipients = len(targets)
    db.commit()
    db.refresh(c)
    try:
        audit_from_request(
            db, request if "request" in dir() else None, current_user,
            action="campaign.create",
            category="campaign",
            severity="low",
            resource_type="campaign",
            resource_id=getattr(c, "id", None) or getattr(campaign, "id", None),
            message="Campaign created",
        )
    except Exception:
        pass
    return _campaign_dict(c, {"recipients_created": len(targets)})


@router.get("/{campaign_id}")
def get_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    recipients = (
        db.query(CampaignRecipient)
        .filter(CampaignRecipient.campaign_id == campaign_id)
        .all()
    )
    return _campaign_dict(
        c,
        {
            "recipients": [
                {
                    "id": r.id,
                    "user_id": r.user_id,
                    "email": r.email,
                    "full_name": r.full_name,
                    "department_id": r.department_id,
                    "status": r.status,
                    "sent_at": r.sent_at.isoformat() if r.sent_at else None,
                    "opened_at": r.opened_at.isoformat() if r.opened_at else None,
                    "clicked_at": r.clicked_at.isoformat() if r.clicked_at else None,
                    "reported_at": r.reported_at.isoformat() if r.reported_at else None,
                }
                for r in recipients
            ]
        },
    )


@router.put("/{campaign_id}")
def update_campaign(
    campaign_id: str,
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    for key in ("name", "description", "template_id", "status"):
        if key in body and body[key] is not None:
            setattr(c, key, body[key])
    if "scheduled_at" in body:
        if body["scheduled_at"]:
            c.scheduled_at = datetime.fromisoformat(body["scheduled_at"].replace("Z", "+00:00"))
            c.status = "scheduled"
        else:
            c.scheduled_at = None
    if "target_departments" in body and hasattr(c, "target_departments"):
        c.target_departments = body["target_departments"]
    if "target_user_ids" in body and hasattr(c, "target_user_ids"):
        c.target_user_ids = body["target_user_ids"]
    db.commit()
    return _campaign_dict(c)


@router.delete("/{campaign_id}")
def delete_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    db.query(CampaignRecipient).filter(CampaignRecipient.campaign_id == campaign_id).delete()
    db.delete(c)
    db.commit()
    try:
        audit_from_request(
            db, None, current_user,
            action="campaign.delete",
            category="campaign",
            severity="medium",
            resource_type="campaign",
            resource_id=campaign_id,
            message="Campaign deleted",
        )
    except Exception:
        pass
    return {"message": "Campaign deleted"}




@router.post("/{campaign_id}/schedule")
def schedule_campaign(
    campaign_id: str,
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Body: { "scheduled_at": "2026-08-12T10:00:00+05:00" }"""
    c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    raw = body.get("scheduled_at")
    if not raw:
        raise HTTPException(400, "scheduled_at required (ISO datetime)")
    try:
        when = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
    except Exception:
        raise HTTPException(400, "invalid scheduled_at")
    c.scheduled_at = when
    c.status = "scheduled"
    db.commit()
    db.refresh(c)
    return _campaign_dict(c)

@router.post("/{campaign_id}/launch")
def launch_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    request: Request = None,
):
    """Launch campaign: send phishing emails via configured SMTP."""
    c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not c:
        raise HTTPException(404, "Campaign not found")

    org_id = getattr(c, "organization_id", None) or getattr(current_user, "organization_id", None)

    rows = db.query(CampaignRecipient).filter(CampaignRecipient.campaign_id == campaign_id).all()
    if not rows:
        dept_ids = getattr(c, "target_departments", None) or []
        user_ids = getattr(c, "target_user_ids", None) or []
        targets = _resolve_targets(db, org_id, dept_ids, user_ids)
        for u in targets:
            if not getattr(u, "email", None):
                continue
            rec = CampaignRecipient(
                id=str(uuid.uuid4()),
                campaign_id=c.id,
                user_id=u.id,
                email=u.email,
                full_name=getattr(u, "full_name", None) or getattr(u, "username", None),
                department_id=getattr(u, "department_id", None),
                status="pending",
                tracking_token=secrets.token_urlsafe(24),
            )
            db.add(rec)
        db.flush()
        rows = db.query(CampaignRecipient).filter(CampaignRecipient.campaign_id == campaign_id).all()

    if not rows:
        raise HTTPException(400, "No recipients to launch")

    try:
        cfg = resolve_config(db, str(org_id), getattr(c, "email_config_id", None))
    except ValueError as e:
        raise HTTPException(400, str(e))

    subject = c.name or "Security notice"
    html = "<p>Hello {{user_name}},</p><p>Please review this message.</p>"
    plain = "Hello {{user_name}}, please review this message."
    if EmailTemplate is not None and getattr(c, "template_id", None):
        tpl = db.query(EmailTemplate).filter(EmailTemplate.id == c.template_id).first()
        if tpl:
            subject = tpl.subject or subject
            html = tpl.content or html
            plain = getattr(tpl, "plain_text", None) or plain

    import os
    base = str(request.base_url).rstrip("/") if request else "http://127.0.0.1:8000"
    base = os.getenv("PUBLIC_API_BASE", base)

    sent = 0
    failed = 0
    errors = []
    for r in rows:
        if r.sent_at and r.status not in ("pending", "failed"):
            continue
        token = r.tracking_token or secrets.token_urlsafe(24)
        r.tracking_token = token
        name = r.full_name or r.email or "User"
        body_html = (html or "").replace("{{user_name}}", name).replace("{{email}}", r.email or "")
        body_plain = (plain or "").replace("{{user_name}}", name).replace("{{email}}", r.email or "")
        pixel = f'<img src="{base}/api/v1/campaigns/track/open/{token}" width="1" height="1" alt="" />'
        if "</body>" in body_html.lower():
            body_html = re.sub(r"(?i)</body>", pixel + "</body>", body_html, count=1)
        else:
            body_html = body_html + pixel
        report_url = f"{base}/api/v1/campaigns/track/report/{token}"
        body_html += (
            f'<p style="margin-top:16px;font-size:12px">'
            f'<a href="{report_url}">Report this email to IT Security</a></p>'
        )
        click_url = f"{base}/api/v1/campaigns/track/click/{token}"
        body_html = re.sub(
            r"href=[\"\'](https?://[^\"\']+)[\"\']",
            f'href="{click_url}"',
            body_html,
            count=1,
            flags=re.I,
        )
        try:
            send_email(cfg, r.email, subject, body_html, body_plain)
            r.status = "sent"
            r.sent_at = _now()
            sent += 1
            _log_event(db, c.id, r.user_id, "sent", recipient_id=r.id, request=request)
        except Exception as ex:
            r.status = "failed"
            failed += 1
            errors.append({"email": r.email, "error": str(ex)[:200]})

    c.launched_at = _now()
    c.status = "in_progress"
    _recalc_campaign_counts(db, c)
    db.commit()
    try:
        audit_from_request(
            db, request, current_user,
            action="campaign.launch",
            category="campaign",
            severity="medium",
            resource_type="campaign",
            resource_id=c.id,
            message=f"Launched campaign {c.name}",
            details={"sent": sent, "failed": failed, "from_email": getattr(cfg, "from_email", None)},
        )
    except Exception:
        pass
    return {
        **_campaign_dict(c),
        "sent": sent,
        "failed": failed,
        "errors": errors[:15],
        "from_email": cfg.from_email,
        "smtp_profile": cfg.name,
    }
    # audit below is wrong place

@router.post("/{campaign_id}/complete")
def complete_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    _recalc_campaign_counts(db, c)
    c.status = "completed"
    c.completed_at = _now()
    db.commit()
    return _campaign_dict(c)


# ─── Public tracking (no auth — pixel / link) ────────────────────────────────

@router.get("/track/open/{token}")
def track_open(token: str, request: Request, db: Session = Depends(get_db)):
    r = db.query(CampaignRecipient).filter(CampaignRecipient.tracking_token == token).first()
    if r and not r.opened_at:
        r.opened_at = _now()
        if r.status == "sent":
            r.status = "opened"
        c = db.query(Campaign).filter(Campaign.id == r.campaign_id).first()
        if c:
            _recalc_campaign_counts(db, c)
        _log_event(db, r.campaign_id, r.user_id, "opened", r.id, request)
        db.commit()
    # 1x1 gif
    pixel = (
        b"GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04"
        b"\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;"
    )
    return Response(content=pixel, media_type="image/gif")


@router.get("/track/click/{token}")
def track_click(token: str, request: Request, db: Session = Depends(get_db)):
    r = db.query(CampaignRecipient).filter(CampaignRecipient.tracking_token == token).first()
    landing = "https://example.com/security-awareness-training"
    if r:
        if not r.opened_at:
            r.opened_at = _now()
        if not r.clicked_at:
            r.clicked_at = _now()
            r.status = "clicked"
            c = db.query(Campaign).filter(Campaign.id == r.campaign_id).first()
            if c:
                _recalc_campaign_counts(db, c)
            _log_event(db, r.campaign_id, r.user_id, "clicked", r.id, request)
            db.commit()
    from fastapi.responses import RedirectResponse
    return RedirectResponse(landing)



@router.get("/track/report/{token}")
def track_report_get(token: str, request: Request, db: Session = Depends(get_db)):
    r = db.query(CampaignRecipient).filter(CampaignRecipient.tracking_token == token).first()
    if not r:
        return Response("<h3>Invalid or expired link</h3>", media_type="text/html")
    r.reported_at = _now()
    r.status = "reported"
    if not r.opened_at:
        r.opened_at = _now()
    db.commit()
    try:
        _recalc_campaign_counts(db, db.query(Campaign).filter(Campaign.id == r.campaign_id).first())
        db.commit()
    except Exception:
        pass
    return Response(
        "<!DOCTYPE html><html><body style='font-family:sans-serif;padding:2rem;background:#0f172a;color:#e2e8f0'>"
        "<h2>Reported</h2><p>Thank you. This message was reported to your security team.</p>"
        "<p style='color:#94a3b8;font-size:12px'>You can close this window.</p></body></html>",
        media_type="text/html",
    )


@router.post("/track/report/{token}")
def track_report(token: str, request: Request, db: Session = Depends(get_db)):
    r = db.query(CampaignRecipient).filter(CampaignRecipient.tracking_token == token).first()
    if not r:
        raise HTTPException(404, "Invalid token")
    r.reported_at = _now()
    r.status = "reported"
    c = db.query(Campaign).filter(Campaign.id == r.campaign_id).first()
    if c:
        _recalc_campaign_counts(db, c)
    _log_event(db, r.campaign_id, r.user_id, "reported", r.id, request)
    db.commit()
    return {"message": "Reported — good catch"}


# ─── Results ────────────────────────────────────────────────────────────────

@router.get("/results/overview")
def results_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(Campaign).order_by(Campaign.created_at.desc())
    if getattr(current_user, "organization_id", None) and hasattr(Campaign, "organization_id"):
        q = q.filter(
            (Campaign.organization_id == current_user.organization_id)
            | (Campaign.organization_id.is_(None))
        )
    campaigns = q.limit(50).all()
    items = []
    for c in campaigns:
        d = _campaign_dict(c)
        if d["sent_count"] or d["status"] in ("completed", "in_progress"):
            items.append(d)
    summary = {
        "campaigns": len(items),
        "sent": sum(i["sent_count"] for i in items),
        "opened": sum(i["opened_count"] for i in items),
        "clicked": sum(i["clicked_count"] for i in items),
        "reported": sum(i["reported_count"] for i in items),
    }
    return {"summary": summary, "campaigns": items}


@router.post("/{campaign_id}/simulate-activity")
def simulate_activity(
    campaign_id: str,
    body: dict = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Dev helper: randomly open/click/report some sent recipients for demo analytics."""
    import random

    body = body or {}
    open_pct = float(body.get("open_pct", 40))
    click_pct = float(body.get("click_pct", 15))
    report_pct = float(body.get("report_pct", 8))

    c = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not c:
        raise HTTPException(404, "Campaign not found")
    rows = (
        db.query(CampaignRecipient)
        .filter(CampaignRecipient.campaign_id == campaign_id, CampaignRecipient.status != "pending")
        .all()
    )
    for r in rows:
        if random.random() * 100 < open_pct and not r.opened_at:
            r.opened_at = _now()
            r.status = "opened"
        if random.random() * 100 < click_pct:
            if not r.opened_at:
                r.opened_at = _now()
            r.clicked_at = _now()
            r.status = "clicked"
        if random.random() * 100 < report_pct:
            r.reported_at = _now()
            r.status = "reported"
    _recalc_campaign_counts(db, c)
    db.commit()
    return _campaign_dict(c)
