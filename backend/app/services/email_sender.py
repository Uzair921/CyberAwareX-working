"""Send mail via EmailConfiguration row."""
import smtplib
import ssl
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional
from app.models.email_configuration import EmailConfiguration


def send_email(
    cfg: EmailConfiguration,
    to_email: str,
    subject: str,
    body_html: str,
    body_text: str = "",
    extra_headers: Optional[dict] = None,
) -> None:
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{cfg.from_name} <{cfg.from_email}>"
    msg["To"] = to_email
    if cfg.reply_to:
        msg["Reply-To"] = cfg.reply_to
    if extra_headers:
        for k, v in extra_headers.items():
            msg[k] = v
    if body_text:
        msg.attach(MIMEText(body_text, "plain"))
    msg.attach(MIMEText(body_html, "html"))

    password = cfg.smtp_password_enc or ""
    if cfg.use_ssl:
        ctx = ssl.create_default_context()
        with smtplib.SMTP_SSL(cfg.smtp_host, cfg.smtp_port, context=ctx, timeout=45) as server:
            if cfg.smtp_username:
                server.login(cfg.smtp_username, password)
            server.sendmail(cfg.from_email, [to_email], msg.as_string())
    else:
        with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=45) as server:
            if cfg.use_tls:
                server.starttls(context=ssl.create_default_context())
            if cfg.smtp_username:
                server.login(cfg.smtp_username, password)
            server.sendmail(cfg.from_email, [to_email], msg.as_string())


def resolve_config(db, organization_id: str, email_config_id: Optional[str] = None) -> EmailConfiguration:
    from sqlalchemy.orm import Session
    q = db.query(EmailConfiguration).filter(
        EmailConfiguration.organization_id == organization_id,
        EmailConfiguration.is_active == True,
    )
    if email_config_id:
        row = q.filter(EmailConfiguration.id == email_config_id).first()
        if row:
            return row
    row = q.filter(EmailConfiguration.is_default == True).first()
    if row:
        return row
    row = q.first()
    if not row:
        raise ValueError("No active email configuration for this organization")
    return row
