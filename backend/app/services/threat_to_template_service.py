# backend/app/services/threat_to_template_service.py
"""
ThreatToTemplateService
-----------------------
Rule-based generator that converts Threat Intelligence items
(incidents, feeds, APT groups, CVEs, FeedAnalyzer output)
into realistic phishing simulation templates for security awareness training.

No LLM required. Fully offline / deterministic.
"""

from __future__ import annotations

import random
import re
import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.threat_intel import ThreatIncident, ThreatFeed
from app.models.apt import APTGroup
from app.models.email_template import EmailTemplate
from app.models.organization import Organization
from app.models.department import Department


# ---------------------------------------------------------------------------
# Mapping tables
# ---------------------------------------------------------------------------

TI_ATTACK_TO_PHISHING = {
    "ransomware": "whaling",
    "phishing": "email_phishing",
    "spear-phish": "spear_phishing",
    "spear phishing": "spear_phishing",
    "malware": "attachment_phishing",
    "vulnerability": "email_phishing",
    "zero-day": "email_phishing",
    "zero day": "email_phishing",
    "data-breach": "email_phishing",
    "data breach": "email_phishing",
    "apt": "spear_phishing",
    "ddos": "email_phishing",
    "bec": "bec",
    "business email compromise": "bec",
}

SEVERITY_URGENCY = {
    "critical": {
        "prefix": "🔴 CRITICAL",
        "words": ["immediately", "within the next 2 hours", "emergency"],
        "button": "SECURE ACCOUNT NOW",
        "color": "#b71c1c",
    },
    "high": {
        "prefix": "⚠️ URGENT",
        "words": ["as soon as possible", "within 24 hours", "priority"],
        "button": "VERIFY & PROTECT",
        "color": "#d32f2f",
    },
    "medium": {
        "prefix": "📢 IMPORTANT",
        "words": ["promptly", "at your earliest convenience", "today"],
        "button": "REVIEW DETAILS",
        "color": "#f57c00",
    },
    "low": {
        "prefix": "ℹ️ NOTICE",
        "words": ["when convenient", "in the coming days", "recommended"],
        "button": "VIEW INFORMATION",
        "color": "#1976d2",
    },
}

INDUSTRY_SENDERS = {
    "financial": ("Fraud Prevention Team", "fraud-alert"),
    "healthcare": ("Clinical IT Security", "clinical-security"),
    "government": ("Cyber Defense Center", "cyber-defense"),
    "energy": ("Grid Security Operations", "grid-security"),
    "technology": ("Product Security Team", "product-security"),
    "general": ("Information Security", "security"),
}


class ThreatToTemplateService:
    """Convert threat-intelligence objects into phishing simulation templates."""

    # ------------------------------------------------------------------
    # Public entry points
    # ------------------------------------------------------------------

    @staticmethod
    async def generate_from_incident(
        incident_id: str,
        db: Session,
        org_id: Optional[str] = None,
        save: bool = False,
        created_by: Optional[str] = None,
    ) -> Dict[str, Any]:
        incident = db.query(ThreatIncident).filter(ThreatIncident.id == incident_id).first()
        if not incident:
            return {"success": False, "error": "Incident not found"}

        org_data = ThreatToTemplateService._load_org_data(db, org_id)
        context = ThreatToTemplateService._build_context_from_incident(incident)
        template = ThreatToTemplateService._build_template(context, org_data)

        if save:
            saved = ThreatToTemplateService._persist_template(
                db, template, context, created_by, source_type="ti_incident", source_id=incident_id
            )
            template["id"] = saved.id

        return {"success": True, "template": template}

    @staticmethod
    async def generate_from_feed(
        feed_id: str,
        db: Session,
        org_id: Optional[str] = None,
        save: bool = False,
        created_by: Optional[str] = None,
    ) -> Dict[str, Any]:
        feed = db.query(ThreatFeed).filter(ThreatFeed.id == feed_id).first()
        if not feed:
            return {"success": False, "error": "Feed not found"}

        org_data = ThreatToTemplateService._load_org_data(db, org_id)
        context = ThreatToTemplateService._build_context_from_feed(feed)
        template = ThreatToTemplateService._build_template(context, org_data)

        if save:
            saved = ThreatToTemplateService._persist_template(
                db, template, context, created_by, source_type="ti_feed", source_id=feed_id
            )
            template["id"] = saved.id

        return {"success": True, "template": template}

    @staticmethod
    async def generate_from_apt(
        apt_id: str,
        db: Session,
        org_id: Optional[str] = None,
        save: bool = False,
        created_by: Optional[str] = None,
    ) -> Dict[str, Any]:
        apt = db.query(APTGroup).filter(APTGroup.id == apt_id).first()
        if not apt:
            return {"success": False, "error": "APT group not found"}

        org_data = ThreatToTemplateService._load_org_data(db, org_id)
        context = ThreatToTemplateService._build_context_from_apt(apt)
        template = ThreatToTemplateService._build_template(context, org_data)

        if save:
            saved = ThreatToTemplateService._persist_template(
                db, template, context, created_by, source_type="ti_apt", source_id=apt_id
            )
            template["id"] = saved.id

        return {"success": True, "template": template}

    @staticmethod
    async def generate_from_analysis(
        analysis: Dict[str, Any],
        db: Session,
        org_id: Optional[str] = None,
        save: bool = False,
        created_by: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Accept raw output from FeedAnalyzer.analyze_feed_content()."""
        if not analysis:
            return {"success": False, "error": "Empty analysis"}

        org_data = ThreatToTemplateService._load_org_data(db, org_id)
        context = ThreatToTemplateService._build_context_from_analysis(analysis)
        template = ThreatToTemplateService._build_template(context, org_data)

        if save:
            saved = ThreatToTemplateService._persist_template(
                db, template, context, created_by, source_type="ti_analysis", source_id=None
            )
            template["id"] = saved.id

        return {"success": True, "template": template}

    @staticmethod
    async def generate_from_cve(
        cve_id: str,
        description: str = "",
        severity: str = "high",
        db: Session = None,
        org_id: Optional[str] = None,
        save: bool = False,
        created_by: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Standalone CVE → template (no DB row required)."""
        org_data = ThreatToTemplateService._load_org_data(db, org_id) if db else {}
        context = {
            "title": f"Security Advisory – {cve_id}",
            "summary": description or f"Critical vulnerability {cve_id} is being actively discussed.",
            "severity": severity.lower() if severity else "high",
            "attack_type": "vulnerability",
            "industries": [],
            "cves": [cve_id],
            "key_points": [f"Vulnerability identifier: {cve_id}"],
            "source_label": "Vulnerability Intelligence",
        }
        template = ThreatToTemplateService._build_template(context, org_data)

        if save and db:
            saved = ThreatToTemplateService._persist_template(
                db, template, context, created_by, source_type="ti_cve", source_id=cve_id
            )
            template["id"] = saved.id

        return {"success": True, "template": template}

    @staticmethod
    async def bulk_generate_from_recent(
        db: Session,
        days: int = 7,
        limit: int = 5,
        min_severity: str = "high",
        org_id: Optional[str] = None,
        save: bool = False,
        created_by: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Pull recent high-severity incidents and turn each into a template."""
        from datetime import timedelta

        cutoff = datetime.utcnow() - timedelta(days=days)
        severity_order = {"critical": 4, "high": 3, "medium": 2, "low": 1}
        min_score = severity_order.get(min_severity.lower(), 3)

        incidents = (
            db.query(ThreatIncident)
            .filter(ThreatIncident.published_date >= cutoff)
            .order_by(ThreatIncident.published_date.desc())
            .limit(50)
            .all()
        )

        selected = [
            i for i in incidents
            if severity_order.get((i.severity or "medium").lower(), 2) >= min_score
        ][:limit]

        results = []
        for inc in selected:
            res = await ThreatToTemplateService.generate_from_incident(
                inc.id, db, org_id=org_id, save=save, created_by=created_by
            )
            if res.get("success"):
                results.append(res["template"])

        return {"success": True, "count": len(results), "templates": results}

    # ------------------------------------------------------------------
    # Context builders
    # ------------------------------------------------------------------

    @staticmethod
    def _build_context_from_incident(incident: ThreatIncident) -> Dict[str, Any]:
        indicators = incident.indicators or []
        cves = []
        if isinstance(indicators, dict):
            cves = list(indicators.get("cves") or [])
        elif isinstance(indicators, list):
            for item in indicators:
                found = re.findall(r"CVE-\d{4}-\d{4,7}", str(item), re.I)
                cves.extend(found)

        # also pull CVEs from title/description
        blob = f"{incident.title or ''} {incident.description or ''}"
        found_cves = re.findall(r"CVE-\d{4}-\d{4,7}", blob, re.I)
        cves = list(set(list(cves) + found_cves))

        attack = ThreatToTemplateService._guess_attack_type(text, incident.source)

        return {
            "title": incident.title or "Security Incident",
            "summary": (incident.description or "")[:800],
            "severity": (incident.severity or "medium").lower(),
            "attack_type": attack,
            "industries": [],
            "cves": cves[:5],
            "key_points": ThreatToTemplateService._extract_sentences(incident.description or "", 4),
            "source_label": incident.source or "Threat Intelligence",
            "published": incident.published_date,
        }

    @staticmethod
    def _build_context_from_feed(feed: ThreatFeed) -> Dict[str, Any]:
        text = f"{feed.title or ''} {feed.summary or ''}"
        attack = ThreatToTemplateService._guess_attack_type(text, feed.category or feed.source)
        cves = re.findall(r"CVE-\d{4}-\d{4,7}", text, re.I)

        return {
            "title": feed.title or "Threat Feed Item",
            "summary": (feed.summary or "")[:800],
            "severity": "medium",
            "attack_type": attack,
            "industries": [],
            "cves": list(set(cves))[:5],
            "key_points": ThreatToTemplateService._extract_sentences(feed.summary or "", 4),
            "source_label": feed.source or "Threat Feed",
            "published": feed.published_date,
        }

    @staticmethod
    def _build_context_from_apt(apt: APTGroup) -> Dict[str, Any]:
        industries = apt.target_industries or []
        techniques = apt.techniques or []
        software = apt.software or []

        summary_parts = []
        if apt.description:
            summary_parts.append(apt.description[:400])
        if techniques:
            summary_parts.append(f"Known techniques: {', '.join(techniques[:6])}")
        if software:
            summary_parts.append(f"Associated tools: {', '.join(software[:5])}")

        return {
            "title": f"Activity associated with {apt.name}",
            "summary": " ".join(summary_parts),
            "severity": "high",
            "attack_type": "apt",
            "industries": industries if isinstance(industries, list) else [],
            "cves": [],
            "key_points": [
                f"Threat actor: {apt.name}",
                f"Aliases: {', '.join(apt.aliases or [])}" if apt.aliases else "",
                f"Origin: {apt.origin}" if apt.origin else "",
            ],
            "source_label": f"APT Intelligence – {apt.name}",
            "published": apt.last_sync or apt.updated_at,
        }

    @staticmethod
    def _build_context_from_analysis(analysis: Dict[str, Any]) -> Dict[str, Any]:
        attack_info = analysis.get("attack_type") or {}
        primary = attack_info.get("primary") if isinstance(attack_info, dict) else str(attack_info)
        iocs = analysis.get("iocs") or {}

        return {
            "title": analysis.get("title") or "Threat Analysis",
            "summary": analysis.get("summary") or analysis.get("full_text_preview") or "",
            "severity": (analysis.get("severity") or "medium").lower(),
            "attack_type": (primary or "phishing").lower(),
            "industries": analysis.get("target_industry") or [],
            "cves": (iocs.get("cves") or [])[:5],
            "key_points": analysis.get("key_points") or [],
            "source_label": "Feed Analyzer",
            "published": None,
        }

    # ------------------------------------------------------------------
    # Core template builder
    # ------------------------------------------------------------------

    @staticmethod
    def _build_template(context: Dict[str, Any], org_data: Dict[str, Any]) -> Dict[str, Any]:
        company = org_data.get("name") or "Your Organization"
        sector = (org_data.get("sector") or "General").lower()
        departments = org_data.get("departments") or ["IT", "Operations"]
        target_dept = random.choice(departments) if departments else "IT"
        if isinstance(target_dept, dict):
            target_dept = target_dept.get("name", "IT")

        severity = context.get("severity", "medium")
        urgency = SEVERITY_URGENCY.get(severity, SEVERITY_URGENCY["medium"])
        attack_raw = (context.get("attack_type") or "phishing").lower()
        phish_type = TI_ATTACK_TO_PHISHING.get(attack_raw, "email_phishing")

        # Industry-aware sender
        sender_key = "general"
        for ind in (context.get("industries") or []):
            key = str(ind).lower()
            if key in INDUSTRY_SENDERS:
                sender_key = key
                break
        if sector in INDUSTRY_SENDERS:
            sender_key = sector

        from_name, from_local = INDUSTRY_SENDERS.get(sender_key, INDUSTRY_SENDERS["general"])
        domain = re.sub(r"[^a-z0-9]", "", company.lower())[:18] or "company"
        from_email = f"{from_local}@{domain}-alert.com"

        cve_str = ", ".join(context.get("cves") or []) or None
        title = context.get("title") or "Security Alert"
        short_title = title[:70] + ("…" if len(title) > 70 else "")

        # ---- Subject lines by phishing type ----
        if phish_type == "whaling":
            subject = f"{urgency['prefix']}: Executive Authorization Required – Related to Recent {short_title}"
            difficulty = "expert"
        elif phish_type == "bec":
            subject = f"{urgency['prefix']}: Updated Payment Instructions – Security Review"
            difficulty = "expert"
        elif phish_type == "spear_phishing":
            subject = f"{urgency['prefix']}: Personalized Security Briefing – {target_dept}"
            difficulty = "hard"
        elif phish_type == "attachment_phishing":
            subject = f"{urgency['prefix']}: Confidential Report Attached – Action Required"
            difficulty = "medium"
        else:
            if cve_str:
                subject = f"{urgency['prefix']}: Critical Patch Available ({cve_str}) – Install {urgency['words'][0]}"
            else:
                subject = f"{urgency['prefix']}: Security Incident Response – {short_title}"
            difficulty = "medium" if severity in ("critical", "high") else "easy"

        # ---- HTML body ----
        html = ThreatToTemplateService._render_html(
            company=company,
            from_name=from_name,
            urgency=urgency,
            context=context,
            target_dept=target_dept,
            phish_type=phish_type,
            cve_str=cve_str,
            button_text=urgency["button"],
        )

        name = f"TI – {phish_type.replace('_', ' ').title()} – {short_title[:40]}"

        return {
            "name": name,
            "subject": subject,
            "from_name": from_name,
            "from_email": from_email,
            "content": html,
            "plain_text": ThreatToTemplateService._html_to_plain(html),
            "category": "ti_generated",
            "difficulty": difficulty,
            "attack_type": phish_type,
            "is_prebuilt": False,
            "is_ai_generated": False,
            "is_ti_generated": True,
            "source_title": title,
            "ti_severity": severity,
            "ti_attack_type": attack_raw,
            "predicted_ctr": ThreatToTemplateService._estimate_ctr(severity, phish_type),
            "usage_count": 0,
        }

    # ------------------------------------------------------------------
    # HTML renderer
    # ------------------------------------------------------------------

    @staticmethod
    def _render_html(
        company: str,
        from_name: str,
        urgency: Dict,
        context: Dict,
        target_dept: str,
        phish_type: str,
        cve_str: Optional[str],
        button_text: str,
    ) -> str:
        color = urgency["color"]
        title = context.get("title") or "Security Alert"
        summary = (context.get("summary") or "A security event requiring your attention has been identified.")[:450]
        key_points = [p for p in (context.get("key_points") or []) if p][:4]
        source_label = context.get("source_label") or "Threat Intelligence"
        now = datetime.utcnow().strftime("%B %d, %Y at %H:%M UTC")
        ref_id = f"TI-{random.randint(100000, 999999)}"

        points_html = ""
        if key_points:
            items = "".join(f"<li>{p[:160]}</li>" for p in key_points)
            points_html = f"""
            <div style="background:#f8f9fa;padding:16px;border-radius:8px;margin:18px 0;">
              <strong>Key points from the advisory:</strong>
              <ul style="margin:8px 0 0 18px;padding:0;">{items}</ul>
            </div>"""

        cve_html = ""
        if cve_str:
            cve_html = f"""
            <p style="margin:12px 0;"><strong>Related vulnerability:</strong>
            <code style="background:#eee;padding:2px 6px;border-radius:4px;">{cve_str}</code></p>"""

        # Slight content variation by type
        if phish_type == "whaling":
            intro = f"This message concerns a high-priority matter linked to recent threat activity (<em>{title}</em>). Executive confirmation is required {urgency['words'][0]}."
        elif phish_type == "bec":
            intro = f"Our finance controls have flagged a possible change related to the advisory <em>{title}</em>. Please validate payment details {urgency['words'][0]}."
        elif phish_type == "attachment_phishing":
            intro = f"A confidential briefing derived from the report <em>{title}</em> is ready for review. Open the secure package {urgency['words'][0]}."
        elif phish_type == "spear_phishing":
            intro = f"This briefing is tailored for the <strong>{target_dept}</strong> team regarding <em>{title}</em>. Please acknowledge {urgency['words'][0]}."
        else:
            intro = f"Our monitoring systems correlated activity described in <em>{title}</em> with accounts in your organization. Verification is required {urgency['words'][0]}."

        return f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>{title}</title>
</head>
<body style="margin:0;padding:0;background:#f0f2f5;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="max-width:640px;margin:24px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 14px rgba(0,0,0,.12);">
    <div style="background:{color};color:#fff;padding:22px 28px;text-align:center;">
      <h1 style="margin:0;font-size:22px;">{urgency['prefix']} – Security Notice</h1>
      <p style="margin:6px 0 0;opacity:.9;font-size:13px;">{company} · {from_name}</p>
    </div>

    <div style="padding:28px;">
      <p>Dear <strong>{{{{user_name}}}}</strong>,</p>

      <p>{intro}</p>

      <div style="background:#fff8e1;border-left:4px solid {color};padding:14px 18px;margin:18px 0;border-radius:6px;">
        <strong>Summary</strong>
        <p style="margin:8px 0 0;">{summary}</p>
      </div>

      {cve_html}
      {points_html}

      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
        <tr><td style="padding:8px;background:#f5f5f5;width:40%;"><strong>Reference</strong></td><td style="padding:8px;">{ref_id}</td></tr>
        <tr><td style="padding:8px;background:#f5f5f5;"><strong>Detected</strong></td><td style="padding:8px;">{now}</td></tr>
        <tr><td style="padding:8px;background:#f5f5f5;"><strong>Department</strong></td><td style="padding:8px;">{target_dept}</td></tr>
        <tr><td style="padding:8px;background:#f5f5f5;"><strong>Source</strong></td><td style="padding:8px;">{source_label}</td></tr>
      </table>

      <p style="text-align:center;margin:28px 0;">
        <a href="{{{{phishing_link}}}}"
           style="display:inline-block;padding:14px 32px;background:{color};color:#ffffff;
                  text-decoration:none;border-radius:6px;font-weight:600;font-size:15px;">
          {button_text}
        </a>
      </p>

      <p style="font-size:13px;color:#666;">
        If you did not expect this message or believe it is suspicious, report it to your security team
        instead of clicking any links. This message is part of an authorized security awareness simulation
        when used inside Defend Core One.
      </p>

      <p style="margin-top:24px;">
        Regards,<br>
        <strong>{from_name}</strong><br>
        {company} Information Security
      </p>
    </div>

    <div style="background:#f5f5f5;padding:14px;text-align:center;font-size:11px;color:#888;">
      © {datetime.utcnow().year} {company}. Generated from threat intelligence for training purposes.
    </div>
  </div>
</body>
</html>"""

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _load_org_data(db: Optional[Session], org_id: Optional[str]) -> Dict[str, Any]:
        if not db or not org_id:
            return {"name": "Your Organization", "sector": "General", "departments": ["IT", "Finance"]}

        org = db.query(Organization).filter(Organization.id == org_id).first()
        if not org:
            return {"name": "Your Organization", "sector": "General", "departments": ["IT", "Finance"]}

        depts = db.query(Department).filter(Department.organization_id == org_id).all()
        return {
            "name": org.name or org.display_name or "Organization",
            "sector": org.sector or org.custom_sector or "General",
            "departments": [d.name for d in depts] or ["IT", "Finance", "Operations"],
            "hq_country": getattr(org, "hq_country", None) or "Global",
        }

    @staticmethod
    def _guess_attack_type(text: str, fallback: Optional[str] = None) -> str:
        tl = (text or "").lower()
        for key in [
            "ransomware", "spear-phish", "spear phishing", "phishing",
            "zero-day", "zero day", "vulnerability", "cve-",
            "data breach", "data-breach", "malware", "bec",
            "business email compromise", "apt", "ddos",
        ]:
            if key in tl:
                return key.replace("-", " ") if key.startswith("data") else key
        if fallback:
            return str(fallback).lower()
        return "phishing"

    @staticmethod
    def _extract_sentences(text: str, limit: int = 4) -> List[str]:
        if not text:
            return []
        parts = re.split(r"(?<=[.!?])\s+", text.strip())
        return [p.strip() for p in parts if len(p.strip()) > 40][:limit]

    @staticmethod
    def _estimate_ctr(severity: str, phish_type: str) -> int:
        base = {"critical": 60, "high": 50, "medium": 40, "low": 30}.get(severity, 40)
        bonus = {"whaling": 15, "bec": 12, "spear_phishing": 10, "attachment_phishing": 5}.get(phish_type, 0)
        return min(base + bonus + random.randint(-5, 8), 85)

    @staticmethod
    def _html_to_plain(html: str) -> str:
        text = re.sub(r"<[^>]+>", " ", html)
        text = re.sub(r"\s+", " ", text)
        return text.strip()[:2000]

    @staticmethod
    def _persist_template(
        db: Session,
        template: Dict[str, Any],
        context: Dict[str, Any],
        created_by: Optional[str],
        source_type: str,
        source_id: Optional[str],
    ) -> EmailTemplate:
        """
        Persist to EmailTemplate.
        Extra TI columns (source_type, source_ti_id, …) are written only if
        the model has been extended; otherwise they are ignored safely.
        """
        row = EmailTemplate(
            id=str(uuid.uuid4()),
            name=template["name"],
            subject=template["subject"],
            content=template["content"],
            plain_text=template.get("plain_text", ""),
            category=template.get("category", "ti_generated"),
            difficulty=template.get("difficulty", "medium"),
            from_name=template.get("from_name"),
            from_email=template.get("from_email"),
            is_prebuilt=False,
            is_ai_generated=False,
            attack_type=template.get("attack_type", "email_phishing"),
            usage_count=0,
            attachments="[]",
            created_by=created_by,
        )

        # Optional columns – set only if present on the model
        for attr, value in [
            ("is_ti_generated", True),
            ("source_type", source_type),
            ("source_ti_id", source_id),
            ("source_title", context.get("title")),
            ("ti_severity", context.get("severity")),
            ("ti_attack_type", context.get("attack_type")),
        ]:
            if hasattr(EmailTemplate, attr):
                setattr(row, attr, value)

        db.add(row)
        db.commit()
        db.refresh(row)
        return row
