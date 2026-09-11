import uuid
import secrets
from datetime import datetime, timezone, timedelta, timedelta
from typing import Optional, List, Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.user import User
from app.utils.security import get_current_active_user
from app.models.training_progress import (
    LearningPath, CourseEnrollment, SafetyAssessment, TrainingCertificate, QuizAttempt
)

router = APIRouter(prefix="/api/v1/training", tags=["Training Progress"])

# --- Digital Safety Assessment questions (Phase 1 set) ---
SAFETY_QUESTIONS = [
    {"id": "q1", "domain": "password", "text": "Do you use a unique password for email and banking?", "good": "yes"},
    {"id": "q2", "domain": "password", "text": "Do you use a password manager?", "good": "yes"},
    {"id": "q3", "domain": "mfa", "text": "Is MFA enabled on your main email account?", "good": "yes"},
    {"id": "q4", "domain": "phishing", "text": "Do you verify unexpected payment or credential requests before acting?", "good": "yes"},
    {"id": "q5", "domain": "phishing", "text": "Would you open an attachment from an unknown sender if it looks urgent?", "good": "no"},
    {"id": "q6", "domain": "privacy", "text": "Do you review app/privacy permissions at least yearly?", "good": "yes"},
    {"id": "q7", "domain": "mobile", "text": "Is your phone locked with PIN/biometric?", "good": "yes"},
    {"id": "q8", "domain": "updates", "text": "Do you install OS and app updates regularly?", "good": "yes"},
    {"id": "q9", "domain": "backup", "text": "Do you keep backups of important files?", "good": "yes"},
    {"id": "q10", "domain": "wifi", "text": "Do you avoid entering passwords on public Wi‑Fi without VPN?", "good": "yes"},
    {"id": "q11", "domain": "financial", "text": "Do you treat unexpected OTP/payment QR requests as suspicious?", "good": "yes"},
    {"id": "q12", "domain": "ai", "text": "Would you share company secrets with a public AI chatbot?", "good": "no"},
]


class SafetySubmit(BaseModel):
    answers: List[dict]  # [{id, answer: yes|no}]


class EnrollBody(BaseModel):
    course_id: str
    user_ids: Optional[List[str]] = None
    department_ids: Optional[List[str]] = None


class ProgressBody(BaseModel):
    progress_percent: int = 0
    status: Optional[str] = None
    score: Optional[float] = None


def _org(u: User):
    return str(getattr(u, "organization_id", None) or "")


@router.get("/safety-questions")
@router.get("/safety-questions/")
def safety_questions(current_user: User = Depends(get_current_active_user)):
    return {"questions": [{"id": q["id"], "domain": q["domain"], "text": q["text"]} for q in SAFETY_QUESTIONS]}


@router.post("/safety-assessment")
@router.post("/safety-assessment/")
def submit_safety(
    body: SafetySubmit,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    by_id = {q["id"]: q for q in SAFETY_QUESTIONS}
    domain_tot = {}
    domain_ok = {}
    detail = []
    for a in body.answers or []:
        qid = a.get("id")
        ans = str(a.get("answer", "")).lower().strip()
        q = by_id.get(qid)
        if not q:
            continue
        good = ans == q["good"]
        d = q["domain"]
        domain_tot[d] = domain_tot.get(d, 0) + 1
        domain_ok[d] = domain_ok.get(d, 0) + (1 if good else 0)
        detail.append({"id": qid, "domain": d, "correct": good})
    domain_scores = {
        d: round(100.0 * domain_ok.get(d, 0) / domain_tot[d], 1) for d in domain_tot
    }
    overall = round(sum(domain_scores.values()) / max(len(domain_scores), 1), 1) if domain_scores else 0.0

    row = SafetyAssessment(
        id=str(uuid.uuid4()),
        user_id=str(current_user.id),
        organization_id=_org(current_user) or None,
        overall_score=overall,
        domain_scores=domain_scores,
        answers_json=detail,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "overall_score": float(row.overall_score or 0),
        "domain_scores": domain_scores,
        "message": "Assessment saved. Review weak domains and start recommended training.",
    }


@router.get("/my/safety-latest")
@router.get("/my/safety-latest/")
def my_safety(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    row = (
        db.query(SafetyAssessment)
        .filter(SafetyAssessment.user_id == str(current_user.id))
        .order_by(SafetyAssessment.created_at.desc())
        .first()
    )
    if not row:
        return {"assessment": None}
    return {
        "assessment": {
            "id": row.id,
            "overall_score": float(row.overall_score or 0),
            "domain_scores": row.domain_scores or {},
            "created_at": row.created_at.isoformat() if row.created_at else None,
        }
    }


@router.post("/enroll")
@router.post("/enroll/")
def enroll(
    body: EnrollBody,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    targets = set(body.user_ids or [])
    if body.department_ids:
        q = db.query(User)
        if hasattr(User, "department_id"):
            q = q.filter(User.department_id.in_(body.department_ids))
        for u in q.all():
            targets.add(str(u.id))
    if not targets:
        targets.add(str(current_user.id))
    created = 0
    for uid in targets:
        exists = (
            db.query(CourseEnrollment)
            .filter(CourseEnrollment.user_id == uid, CourseEnrollment.course_id == body.course_id)
            .first()
        )
        if exists:
            continue
        e = CourseEnrollment(
            id=str(uuid.uuid4()),
            user_id=uid,
            course_id=body.course_id,
            organization_id=_org(current_user) or None,
            status="assigned",
            assigned_by=str(current_user.id),
        )
        db.add(e)
        created += 1
    db.commit()
    return {"enrolled": created}


@router.get("/my/enrollments")
@router.get("/my/enrollments/")
def my_enrollments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    rows = (
        db.query(CourseEnrollment)
        .filter(CourseEnrollment.user_id == str(current_user.id))
        .order_by(CourseEnrollment.created_at.desc())
        .all()
    )
    return {
        "enrollments": [
            {
                "id": r.id,
                "course_id": r.course_id,
                "status": r.status,
                "progress_percent": r.progress_percent,
                "score": float(r.score) if r.score is not None else None,
                "completed_at": r.completed_at.isoformat() if r.completed_at else None,
            }
            for r in rows
        ]
    }


@router.patch("/enrollments/{enrollment_id}")
def update_progress(
    enrollment_id: str,
    body: ProgressBody,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    e = db.query(CourseEnrollment).filter(CourseEnrollment.id == enrollment_id).first()
    if not e or e.user_id != str(current_user.id):
        # allow org_admin update later; for now self only
        if not e:
            raise HTTPException(404, "Enrollment not found")
        role = getattr(current_user, "role", "")
        if role not in ("org_admin", "super_admin") and e.user_id != str(current_user.id):
            raise HTTPException(403, "Forbidden")
    e.progress_percent = max(0, min(100, body.progress_percent))
    if body.status:
        e.status = body.status
    if body.score is not None:
        e.score = body.score
    if e.progress_percent > 0 and not e.started_at:
        e.started_at = datetime.now(timezone.utc)
        e.status = e.status or "in_progress"
    cert_out = None
    if e.progress_percent >= 100:
        e.status = "completed"
        e.completed_at = datetime.now(timezone.utc)
        # auto certificate once
        existing = (
            db.query(TrainingCertificate)
            .filter(
                TrainingCertificate.user_id == e.user_id,
                TrainingCertificate.course_id == e.course_id,
            )
            .first()
        )
        if not existing:
            import secrets
            code = "DCO-" + secrets.token_hex(6).upper()
            cert = TrainingCertificate(
                id=str(__import__("uuid").uuid4()),
                user_id=e.user_id,
                course_id=e.course_id,
                title="Security Awareness Certificate",
                score=e.score or body.score or 100,
                certificate_code=code,
                expires_at=datetime.now(timezone.utc) + timedelta(days=365),
                meta_json={"issuer": "Defend Core One", "auto": True},
            )
            db.add(cert)
            db.flush()
            cert_out = {"id": cert.id, "code": cert.certificate_code, "title": cert.title}
    db.commit()
    return {
        "ok": True,
        "status": e.status,
        "progress_percent": e.progress_percent,
        "certificate": cert_out,
    }


@router.post("/certificates/issue")
def issue_certificate(
    course_id: str,
    score: float = 0,
    title: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    code = "DCO-" + secrets.token_hex(6).upper()
    cert = TrainingCertificate(
        id=str(uuid.uuid4()),
        user_id=str(current_user.id),
        course_id=course_id,
        title=title or "Security Awareness Certificate",
        score=score,
        certificate_code=code,
        expires_at=datetime.now(timezone.utc) + timedelta(days=365),
        meta_json={"issuer": "Defend Core One"},
    )
    db.add(cert)
    db.commit()
    db.refresh(cert)
    return {
        "id": cert.id,
        "certificate_code": cert.certificate_code,
        "title": cert.title,
        "score": float(cert.score or 0),
        "issued_at": cert.issued_at.isoformat() if cert.issued_at else None,
    }


@router.get("/my/certificates")
@router.get("/my/certificates/")
def my_certificates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    rows = (
        db.query(TrainingCertificate)
        .filter(TrainingCertificate.user_id == str(current_user.id))
        .order_by(TrainingCertificate.issued_at.desc())
        .all()
    )
    return {
        "certificates": [
            {
                "id": c.id,
                "title": c.title,
                "code": c.certificate_code,
                "score": float(c.score or 0),
                "course_id": c.course_id,
                "issued_at": c.issued_at.isoformat() if c.issued_at else None,
            }
            for c in rows
        ]
    }


@router.get("/dashboard/me")
@router.get("/dashboard/me/")
def learner_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    enrolls = (
        db.query(CourseEnrollment)
        .filter(CourseEnrollment.user_id == str(current_user.id))
        .all()
    )
    certs = (
        db.query(TrainingCertificate)
        .filter(TrainingCertificate.user_id == str(current_user.id))
        .count()
    )
    safety = (
        db.query(SafetyAssessment)
        .filter(SafetyAssessment.user_id == str(current_user.id))
        .order_by(SafetyAssessment.created_at.desc())
        .first()
    )
    completed = sum(1 for e in enrolls if e.status == "completed")
    return {
        "enrolled": len(enrolls),
        "completed": completed,
        "in_progress": sum(1 for e in enrolls if e.status == "in_progress"),
        "certificates": certs,
        "safety_score": float(safety.overall_score) if safety and safety.overall_score is not None else None,
        "domain_scores": (safety.domain_scores if safety else {}) or {},
    }


@router.get("/certificates/{cert_id}/pdf")
@router.get("/certificates/{cert_id}/pdf/")
def certificate_pdf(
    cert_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    from fastapi.responses import StreamingResponse
    import io
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.pdfgen import canvas
    from reportlab.lib.units import mm
    from reportlab.lib import colors

    cert = db.query(TrainingCertificate).filter(TrainingCertificate.id == cert_id).first()
    if not cert:
        raise HTTPException(404, "Certificate not found")
    role = getattr(current_user, "role", "")
    if cert.user_id != str(current_user.id) and role not in ("org_admin", "super_admin"):
        raise HTTPException(403, "Forbidden")

    buf = io.BytesIO()
    w, h = landscape(A4)
    c = canvas.Canvas(buf, pagesize=landscape(A4))
    # dark background
    c.setFillColor(colors.HexColor("#0B1220"))
    c.rect(0, 0, w, h, fill=1, stroke=0)
    c.setStrokeColor(colors.HexColor("#3B82F6"))
    c.setLineWidth(3)
    c.rect(12 * mm, 12 * mm, w - 24 * mm, h - 24 * mm, fill=0, stroke=1)
    c.setFillColor(colors.HexColor("#3B82F6"))
    c.setFont("Helvetica-Bold", 14)
    c.drawCentredString(w / 2, h - 28 * mm, "DEFEND CORE ONE")
    c.setFillColor(colors.HexColor("#94A3B8"))
    c.setFont("Helvetica", 10)
    c.drawCentredString(w / 2, h - 36 * mm, "Security Awareness Certificate")
    c.setFillColor(colors.HexColor("#E5E7EB"))
    c.setFont("Helvetica-Bold", 22)
    c.drawCentredString(w / 2, h / 2 + 8 * mm, cert.title or "Certificate")
    c.setFont("Helvetica", 11)
    c.setFillColor(colors.HexColor("#94A3B8"))
    c.drawCentredString(w / 2, h / 2 - 5 * mm, f"Code: {cert.certificate_code}")
    score = float(cert.score or 0)
    c.drawCentredString(w / 2, h / 2 - 12 * mm, f"Score: {score:.0f}")
    issued = cert.issued_at.strftime("%Y-%m-%d") if cert.issued_at else "—"
    c.drawCentredString(w / 2, h / 2 - 19 * mm, f"Issued: {issued}")
    c.setFillColor(colors.HexColor("#64748B"))
    c.setFont("Helvetica", 8)
    c.drawCentredString(w / 2, 20 * mm, "This certificate confirms completion of security awareness training on Defend Core One.")
    c.save()
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="certificate-{cert.certificate_code}.pdf"'},
    )


# domain → suggested course title keywords
_DOMAIN_COURSE_HINTS = {
    "password": ["password", "identity", "credential"],
    "mfa": ["mfa", "authentication", "identity"],
    "phishing": ["phish", "email", "social"],
    "privacy": ["privacy", "data"],
    "mobile": ["mobile", "device"],
    "updates": ["patch", "update", "hygiene"],
    "backup": ["backup", "ransomware", "recovery"],
    "wifi": ["wifi", "network"],
    "financial": ["financial", "payment", "fraud"],
    "ai": ["ai", "deepfake", "llm"],
}


@router.get("/recommendations")
@router.get("/recommendations/")
def training_recommendations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Suggest training from weak domains in latest safety assessment."""
    safety = (
        db.query(SafetyAssessment)
        .filter(SafetyAssessment.user_id == str(current_user.id))
        .order_by(SafetyAssessment.created_at.desc())
        .first()
    )
    domain_scores = (safety.domain_scores if safety else {}) or {}
    weak = sorted(
        [(d, float(s)) for d, s in domain_scores.items()],
        key=lambda x: x[1],
    )
    weak = [d for d, s in weak if s < 80][:5]

    # load courses if model available
    courses = []
    try:
        from app.models.training import TrainingCourse  # type: ignore
        courses = db.query(TrainingCourse).limit(200).all()
    except Exception:
        try:
            # generic table via raw if model name differs
            from sqlalchemy import text
            rows = db.execute(text("SELECT id, title, description FROM training_courses LIMIT 200")).fetchall()
            class _C:
                def __init__(self, id, title, description=None):
                    self.id, self.title, self.description = id, title, description
            courses = [_C(r[0], r[1], r[2] if len(r) > 2 else "") for r in rows]
        except Exception:
            courses = []

    suggestions = []
    used = set()
    for domain in weak or ["phishing", "password"]:
        hints = _DOMAIN_COURSE_HINTS.get(domain, [domain])
        matched = None
        for c in courses:
            title = (getattr(c, "title", None) or "").lower()
            desc = (getattr(c, "description", None) or "").lower()
            if any(h in title or h in desc for h in hints) and c.id not in used:
                matched = c
                break
        if matched:
            used.add(matched.id)
            suggestions.append({
                "domain": domain,
                "domain_score": domain_scores.get(domain),
                "course_id": matched.id,
                "course_title": matched.title,
                "reason": f"Improve {domain} (score {domain_scores.get(domain, '—')})",
            })
        else:
            suggestions.append({
                "domain": domain,
                "domain_score": domain_scores.get(domain),
                "course_id": None,
                "course_title": None,
                "reason": f"No course tagged for {domain} yet — create one in Library/Courses",
            })

    return {
        "safety_score": float(safety.overall_score) if safety and safety.overall_score is not None else None,
        "weak_domains": weak,
        "suggestions": suggestions,
    }


class QuizSubmitBody(BaseModel):
    quiz_id: Optional[str] = None
    course_id: Optional[str] = None
    answers: list = []  # [{question_id, answer}] or [{id, answer}]
    score: Optional[float] = None  # client-computed fallback
    pass_percent: float = 70


@router.post("/quizzes/submit")
@router.post("/quizzes/submit/")
def submit_quiz(
    body: QuizSubmitBody,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Record quiz attempt; if pass + course_id, complete enrollment + cert."""
    score = body.score
    if score is None:
        # simple: if answers carry correct flags
        total = len(body.answers or []) or 1
        ok = sum(1 for a in (body.answers or []) if a.get("correct") is True)
        score = round(100.0 * ok / total, 1)

    passed = float(score) >= float(body.pass_percent or 70)

    attempt = QuizAttempt(
        id=str(uuid.uuid4()),
        user_id=str(current_user.id),
        quiz_id=body.quiz_id,
        course_id=body.course_id,
        score=score,
        passed=passed,
        answers_json=body.answers or [],
    )
    db.add(attempt)

    cert_out = None
    enrollment_out = None
    if passed and body.course_id:
        e = (
            db.query(CourseEnrollment)
            .filter(
                CourseEnrollment.user_id == str(current_user.id),
                CourseEnrollment.course_id == body.course_id,
            )
            .first()
        )
        if not e:
            e = CourseEnrollment(
                id=str(uuid.uuid4()),
                user_id=str(current_user.id),
                course_id=body.course_id,
                organization_id=_org(current_user) or None,
                status="in_progress",
                assigned_by=str(current_user.id),
            )
            db.add(e)
            db.flush()
        e.progress_percent = 100
        e.status = "completed"
        e.score = score
        e.completed_at = datetime.now(timezone.utc)
        if not e.started_at:
            e.started_at = datetime.now(timezone.utc)
        enrollment_out = {"id": e.id, "status": e.status}

        existing = (
            db.query(TrainingCertificate)
            .filter(
                TrainingCertificate.user_id == str(current_user.id),
                TrainingCertificate.course_id == body.course_id,
            )
            .first()
        )
        if not existing:
            import secrets
            code = "DCO-" + secrets.token_hex(6).upper()
            cert = TrainingCertificate(
                id=str(uuid.uuid4()),
                user_id=str(current_user.id),
                course_id=body.course_id,
                title="Security Awareness Certificate",
                score=score,
                certificate_code=code,
                expires_at=datetime.now(timezone.utc) + timedelta(days=365),
                meta_json={"issuer": "Defend Core One", "via": "quiz"},
            )
            db.add(cert)
            db.flush()
            cert_out = {"id": cert.id, "code": cert.certificate_code}

    db.commit()
    return {
        "attempt_id": attempt.id,
        "score": score,
        "passed": passed,
        "enrollment": enrollment_out,
        "certificate": cert_out,
    }


@router.get("/learner-summary")
@router.get("/learner-summary/")
def learner_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Single payload for Training dashboard: enrollments + safety + XP + certs."""
    uid = str(current_user.id)
    enrolls = db.query(CourseEnrollment).filter(CourseEnrollment.user_id == uid).all()
    certs = db.query(TrainingCertificate).filter(TrainingCertificate.user_id == uid).count()
    safety = (
        db.query(SafetyAssessment)
        .filter(SafetyAssessment.user_id == uid)
        .order_by(SafetyAssessment.created_at.desc())
        .first()
    )
    xp = 0
    level = 1
    badges = []
    try:
        from app.models.training_scenario import UserTrainingProfile
        prof = db.query(UserTrainingProfile).filter(UserTrainingProfile.user_id == uid).first()
        if prof:
            xp = int(getattr(prof, "total_xp", 0) or 0)
            level = int(getattr(prof, "level", 1) or 1)
            badges = getattr(prof, "badges_json", None) or []
    except Exception:
        pass

    attempts = 0
    try:
        attempts = db.query(QuizAttempt).filter(QuizAttempt.user_id == uid).count()
    except Exception:
        pass

    return {
        "enrolled": len(enrolls),
        "completed": sum(1 for e in enrolls if e.status == "completed"),
        "in_progress": sum(1 for e in enrolls if e.status == "in_progress"),
        "certificates": certs,
        "quiz_attempts": attempts,
        "safety_score": float(safety.overall_score) if safety and safety.overall_score is not None else None,
        "domain_scores": (safety.domain_scores if safety else {}) or {},
        "xp": xp,
        "level": level,
        "badges": badges,
    }

