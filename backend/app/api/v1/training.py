import uuid
from datetime import datetime, timezone
from typing import Optional, List, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field

from app.database.database import get_db
from app.utils.security import get_current_active_user
from app.models.user import User
from app.models.training import (
    TrainingAsset, TrainingCourse, TrainingCourseModule,
    TrainingQuiz, TrainingAssignment, TrainingProgress, TrainingQuizAttempt,
)

router = APIRouter(prefix="/api/v1/training", tags=["Training"])


def _oid(user: User) -> Optional[str]:
    return str(getattr(user, "organization_id", None) or "") or None


# ---------- schemas ----------
class AssetIn(BaseModel):
    title: str
    asset_type: str = "note"
    body: Optional[str] = None
    file_url: Optional[str] = None
    external_url: Optional[str] = None
    level: str = "beginner"
    personas: List[str] = []
    tags: List[str] = []
    duration_minutes: int = 5
    is_published: bool = True

class CourseIn(BaseModel):
    title: str
    description: Optional[str] = None
    level: str = "beginner"
    personas: List[str] = []
    category: Optional[str] = None
    is_mandatory: bool = False
    pass_percent: int = 70
    duration_minutes: int = 30
    renewal_days: Optional[int] = None
    is_published: bool = True
    modules: List[dict] = []  # [{title, asset_ids}]

class QuizIn(BaseModel):
    title: str
    course_id: Optional[str] = None
    pass_percent: int = 70
    time_limit_minutes: Optional[int] = None
    max_attempts: int = 3
    questions: List[dict] = []

class AssignIn(BaseModel):
    course_id: str
    target_type: str = "user"  # user|department|org
    target_ids: List[str] = []
    due_at: Optional[str] = None

class ProgressIn(BaseModel):
    course_id: str
    progress_percent: int = 0
    status: str = "in_progress"
    score: Optional[int] = None

class AttemptIn(BaseModel):
    quiz_id: str
    answers: dict = {}
    score: int = 0
    passed: bool = False


# ---------- assets / library ----------
@router.get("/assets/")
@router.get("/assets")
def list_assets(
    asset_type: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(50, le=200),
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(TrainingAsset)
    oid = _oid(current_user)
    if oid:
        q = q.filter((TrainingAsset.organization_id == oid) | (TrainingAsset.organization_id.is_(None)))
    if asset_type:
        q = q.filter(TrainingAsset.asset_type == asset_type)
    if search:
        q = q.filter(TrainingAsset.title.ilike(f"%{search}%"))
    total = q.count()
    rows = q.order_by(TrainingAsset.created_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "items": [_asset(a) for a in rows]}

@router.post("/assets/")
@router.post("/assets")
def create_asset(
    body: AssetIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    row = TrainingAsset(
        id=str(uuid.uuid4()),
        organization_id=_oid(current_user),
        title=body.title,
        asset_type=body.asset_type,
        body=body.body,
        file_url=body.file_url,
        external_url=body.external_url,
        level=body.level,
        personas=body.personas,
        tags=body.tags,
        duration_minutes=body.duration_minutes,
        is_published=body.is_published,
        created_by=str(current_user.id),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _asset(row)

@router.get("/assets/{asset_id}")
def get_asset(asset_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    row = db.query(TrainingAsset).filter(TrainingAsset.id == asset_id).first()
    if not row:
        raise HTTPException(404, "Asset not found")
    return _asset(row)

@router.delete("/assets/{asset_id}")
def delete_asset(asset_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    row = db.query(TrainingAsset).filter(TrainingAsset.id == asset_id).first()
    if not row:
        raise HTTPException(404, "Asset not found")
    db.delete(row)
    db.commit()
    return {"ok": True}


def _asset(a: TrainingAsset) -> dict:
    return {
        "id": a.id, "title": a.title, "asset_type": a.asset_type,
        "body": a.body, "file_url": a.file_url, "external_url": a.external_url,
        "level": a.level, "personas": a.personas or [], "tags": a.tags or [],
        "duration_minutes": a.duration_minutes, "is_published": a.is_published,
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }


# ---------- courses ----------
@router.get("/courses/")
@router.get("/courses")
def list_courses(
    search: Optional[str] = None,
    limit: int = Query(50, le=200),
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(TrainingCourse)
    oid = _oid(current_user)
    if oid:
        q = q.filter((TrainingCourse.organization_id == oid) | (TrainingCourse.organization_id.is_(None)))
    if search:
        q = q.filter(TrainingCourse.title.ilike(f"%{search}%"))
    total = q.count()
    rows = q.order_by(TrainingCourse.created_at.desc()).offset(offset).limit(limit).all()
    return {"total": total, "items": [_course(c, db) for c in rows]}

@router.post("/courses/")
@router.post("/courses")
def create_course(
    body: CourseIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    c = TrainingCourse(
        id=str(uuid.uuid4()),
        organization_id=_oid(current_user),
        title=body.title,
        description=body.description,
        level=body.level,
        personas=body.personas,
        category=body.category,
        is_mandatory=body.is_mandatory,
        pass_percent=body.pass_percent,
        duration_minutes=body.duration_minutes,
        renewal_days=body.renewal_days,
        is_published=body.is_published,
        created_by=str(current_user.id),
    )
    db.add(c)
    db.flush()
    for i, m in enumerate(body.modules or []):
        db.add(TrainingCourseModule(
            id=str(uuid.uuid4()),
            course_id=c.id,
            title=m.get("title") or f"Module {i+1}",
            sort_order=i,
            asset_ids=m.get("asset_ids") or [],
        ))
    db.commit()
    db.refresh(c)
    return _course(c, db)

@router.get("/courses/{course_id}")
def get_course(course_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    c = db.query(TrainingCourse).filter(TrainingCourse.id == course_id).first()
    if not c:
        raise HTTPException(404, "Course not found")
    return _course(c, db)

@router.delete("/courses/{course_id}")
def delete_course(course_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    c = db.query(TrainingCourse).filter(TrainingCourse.id == course_id).first()
    if not c:
        raise HTTPException(404, "Course not found")
    db.delete(c)
    db.commit()
    return {"ok": True}


def _course(c: TrainingCourse, db: Session) -> dict:
    mods = (
        db.query(TrainingCourseModule)
        .filter(TrainingCourseModule.course_id == c.id)
        .order_by(TrainingCourseModule.sort_order)
        .all()
    )
    return {
        "id": c.id, "title": c.title, "description": c.description,
        "level": c.level, "personas": c.personas or [], "category": c.category,
        "is_mandatory": c.is_mandatory, "pass_percent": c.pass_percent,
        "duration_minutes": c.duration_minutes, "renewal_days": c.renewal_days,
        "is_published": c.is_published,
        "modules": [
            {"id": m.id, "title": m.title, "sort_order": m.sort_order, "asset_ids": m.asset_ids or []}
            for m in mods
        ],
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


# ---------- quizzes ----------
@router.get("/quizzes/")
@router.get("/quizzes")
def list_quizzes(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    q = db.query(TrainingQuiz)
    oid = _oid(current_user)
    if oid:
        q = q.filter((TrainingQuiz.organization_id == oid) | (TrainingQuiz.organization_id.is_(None)))
    rows = q.order_by(TrainingQuiz.created_at.desc()).limit(100).all()
    return {"items": [_quiz(x) for x in rows]}

@router.post("/quizzes/")
@router.post("/quizzes")
def create_quiz(body: QuizIn, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    row = TrainingQuiz(
        id=str(uuid.uuid4()),
        organization_id=_oid(current_user),
        title=body.title,
        course_id=body.course_id,
        pass_percent=body.pass_percent,
        time_limit_minutes=body.time_limit_minutes,
        max_attempts=body.max_attempts,
        questions=body.questions,
        created_by=str(current_user.id),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _quiz(row)

def _quiz(q: TrainingQuiz) -> dict:
    return {
        "id": q.id, "title": q.title, "course_id": q.course_id,
        "pass_percent": q.pass_percent, "time_limit_minutes": q.time_limit_minutes,
        "max_attempts": q.max_attempts, "questions": q.questions or [],
    }


# ---------- assignments ----------
@router.post("/assignments/")
@router.post("/assignments")
def create_assignment(body: AssignIn, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    due = None
    if body.due_at:
        try:
            due = datetime.fromisoformat(body.due_at.replace("Z", "+00:00"))
        except Exception:
            pass
    row = TrainingAssignment(
        id=str(uuid.uuid4()),
        organization_id=_oid(current_user),
        course_id=body.course_id,
        target_type=body.target_type,
        target_ids=body.target_ids,
        due_at=due,
        created_by=str(current_user.id),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id, "course_id": row.course_id, "target_type": row.target_type,
        "target_ids": row.target_ids or [], "due_at": row.due_at.isoformat() if row.due_at else None,
    }

@router.get("/assignments/")
@router.get("/assignments")
def list_assignments(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    q = db.query(TrainingAssignment)
    oid = _oid(current_user)
    if oid:
        q = q.filter(TrainingAssignment.organization_id == oid)
    rows = q.order_by(TrainingAssignment.created_at.desc()).limit(100).all()
    return {
        "items": [
            {
                "id": r.id, "course_id": r.course_id, "target_type": r.target_type,
                "target_ids": r.target_ids or [],
                "due_at": r.due_at.isoformat() if r.due_at else None,
            }
            for r in rows
        ]
    }


# ---------- my learning / progress ----------
@router.get("/my/")
@router.get("/my")
def my_learning(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    uid = str(current_user.id)
    oid = _oid(current_user)
    courses = db.query(TrainingCourse).filter(TrainingCourse.is_published == True)
    if oid:
        courses = courses.filter(
            (TrainingCourse.organization_id == oid) | (TrainingCourse.organization_id.is_(None))
        )
    courses = courses.order_by(TrainingCourse.created_at.desc()).limit(50).all()
    prog = {
        p.course_id: p
        for p in db.query(TrainingProgress).filter(TrainingProgress.user_id == uid).all()
    }
    items = []
    for c in courses:
        p = prog.get(c.id)
        items.append({
            **{k: v for k, v in _course(c, db).items() if k != "modules"},
            "status": p.status if p else "not_started",
            "progress_percent": p.progress_percent if p else 0,
            "score": p.score if p else None,
        })
    return {"items": items}

@router.post("/progress/")
@router.post("/progress")
def upsert_progress(body: ProgressIn, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    uid = str(current_user.id)
    row = (
        db.query(TrainingProgress)
        .filter(TrainingProgress.user_id == uid, TrainingProgress.course_id == body.course_id)
        .first()
    )
    now = datetime.now(timezone.utc)
    if not row:
        row = TrainingProgress(
            id=str(uuid.uuid4()),
            user_id=uid,
            course_id=body.course_id,
            organization_id=_oid(current_user),
            started_at=now,
        )
        db.add(row)
    row.progress_percent = body.progress_percent
    row.status = body.status
    if body.score is not None:
        row.score = body.score
    if body.status == "completed":
        row.completed_at = now
        row.progress_percent = 100
    db.commit()
    return {"ok": True, "status": row.status, "progress_percent": row.progress_percent}

@router.post("/quiz-attempts/")
@router.post("/quiz-attempts")
def submit_attempt(body: AttemptIn, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    row = TrainingQuizAttempt(
        id=str(uuid.uuid4()),
        quiz_id=body.quiz_id,
        user_id=str(current_user.id),
        score=body.score,
        passed=body.passed,
        answers=body.answers,
    )
    db.add(row)
    db.commit()
    return {"id": row.id, "score": row.score, "passed": row.passed}


@router.get("/dashboard/")
@router.get("/dashboard")
def training_dashboard(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    oid = _oid(current_user)
    aq = db.query(TrainingAsset)
    cq = db.query(TrainingCourse)
    pq = db.query(TrainingProgress)
    if oid:
        aq = aq.filter((TrainingAsset.organization_id == oid) | (TrainingAsset.organization_id.is_(None)))
        cq = cq.filter((TrainingCourse.organization_id == oid) | (TrainingCourse.organization_id.is_(None)))
        pq = pq.filter(TrainingProgress.organization_id == oid)
    total_c = cq.count()
    completed = pq.filter(TrainingProgress.status == "completed").count()
    in_prog = pq.filter(TrainingProgress.status == "in_progress").count()
    return {
        "assets": aq.count(),
        "courses": total_c,
        "assignments": db.query(TrainingAssignment).filter(
            TrainingAssignment.organization_id == oid if oid else True
        ).count() if oid else db.query(TrainingAssignment).count(),
        "completed_enrollments": completed,
        "in_progress": in_prog,
    }


# ---------- file upload + generate ----------
from fastapi import File, UploadFile
import os
import shutil

UPLOAD_DIR = os.path.join(os.getcwd(), "uploads", "training")
os.makedirs(UPLOAD_DIR, exist_ok=True)


@router.post("/upload/")
@router.post("/upload")
async def upload_training_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_active_user),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    allowed = {
        ".pdf", ".png", ".jpg", ".jpeg", ".gif", ".webp",
        ".mp4", ".webm", ".mp3", ".wav",
        ".pptx", ".ppt", ".docx", ".doc", ".txt", ".md",
    }
    if ext not in allowed:
        raise HTTPException(400, "File type not allowed: " + ext)
    name = uuid.uuid4().hex + ext
    path = os.path.join(UPLOAD_DIR, name)
    with open(path, "wb") as out:
        shutil.copyfileobj(file.file, out)
    return {
        "file_url": "/uploads/training/" + name,
        "filename": file.filename,
        "size": os.path.getsize(path),
    }


@router.post("/generate/")
@router.post("/generate")
def generate_content(
    body: dict,
    current_user: User = Depends(get_current_active_user),
):
    kind = (body.get("kind") or "summary").lower()
    topic = (body.get("topic") or "Cybersecurity").strip()
    level = body.get("level") or "beginner"
    persona = body.get("persona") or "general"

    if kind == "summary":
        title = "Summary: " + topic
        content = (
            "# " + topic + " — Quick Summary\n\n"
            "## What it is\n"
            + topic + " is a core area of security awareness for **" + persona
            + "** learners at **" + level + "** level.\n\n"
            "## Why it matters\n"
            "- Reduces real-world risk from common attacks\n"
            "- Builds shared language across teams\n"
            "- Supports compliance and security culture\n\n"
            "## Key points\n"
            "1. Recognize the threat early\n"
            "2. Verify before you act (links, requests, attachments)\n"
            "3. Report suspicious activity to the right channel\n"
            "4. Use strong authentication and least privilege\n"
            "5. Keep systems and apps updated\n\n"
            "## Checklist\n"
            "- [ ] I can explain " + topic + " in one sentence\n"
            "- [ ] I know when to report\n"
            "- [ ] I know what not to click / share\n\n"
            "*Generated for Defend Core One training library.*\n"
        )
    elif kind == "article":
        title = "Article: " + topic
        content = (
            "# " + topic + "\n\n"
            "## Introduction\n"
            "This article introduces **" + topic + "** for a **" + persona
            + "** audience (" + level + ").\n\n"
            "## Background\n"
            "Modern organizations face continuous attempts to exploit people and process gaps. "
            "Understanding " + topic + " helps you make safer decisions every day.\n\n"
            "## How attacks typically work\n"
            "1. **Lure** — urgency or curiosity\n"
            "2. **Hook** — request for action (click, open, transfer, approve)\n"
            "3. **Impact** — account takeover, malware, data loss, or fraud\n\n"
            "## Practical defenses\n"
            "### For individuals\n"
            "- Pause before acting on urgent requests\n"
            "- Verify via a second channel\n"
            "- Prefer official portals over email links\n\n"
            "### For teams\n"
            "- Clear reporting path\n"
            "- Least-privilege access\n"
            "- Regular short awareness refreshers\n\n"
            "## Mini scenario\n"
            "You receive a message about \"" + topic + "\" that asks you to act in 10 minutes. "
            "What do you do first?\n\n"
            "**Answer:** Slow down, verify the source, and report if anything feels off.\n\n"
            "## Further practice\n"
            "Complete the related quiz and any assigned simulation.\n\n"
            "---\n"
            "*Educational content for authorized awareness programs only.*\n"
        )
    elif kind == "lesson":
        title = "Lesson: " + topic
        content = (
            "# Lesson — " + topic + "\n\n"
            "**Level:** " + level + " · **Audience:** " + persona + " · **Duration:** ~10–15 min\n\n"
            "## Learning objectives\n"
            "1. Define " + topic + " in plain language\n"
            "2. Identify warning signs\n"
            "3. Choose a safe response\n"
            "4. Know how to report\n\n"
            "## Section 1 — Concepts\n"
            "Explain " + topic + " with everyday examples for " + persona + ".\n\n"
            "## Section 2 — Do / Don't\n"
            "| Do | Don't |\n|----|--------|\n"
            "| Verify unusual requests | Trust urgency alone |\n"
            "| Use official channels | Reuse passwords |\n"
            "| Report quickly | Ignore gut feeling |\n\n"
            "## Section 3 — Practice\n"
            "List three signs related to " + topic + " that may be malicious.\n\n"
            "## Summary\n"
            "Safe habits around " + topic + " protect you and the organization.\n"
        )
    elif kind == "quiz":
        title = "Quiz: " + topic
        questions = [
            {
                "id": "q1",
                "type": "mcq",
                "prompt": "What is the safest first step when something about " + topic + " seems suspicious?",
                "options": ["Act immediately", "Verify and/or report", "Ignore forever", "Share with everyone"],
                "correct": [1],
                "explanation": "Verification and reporting reduce harm.",
            },
            {
                "id": "q2",
                "type": "mcq",
                "prompt": "Which practice best supports awareness of " + topic + "?",
                "options": [
                    "Never update software",
                    "Click all links to investigate",
                    "Pause and verify unusual requests",
                    "Reuse one strong password",
                ],
                "correct": [2],
                "explanation": "Pause-and-verify is a core habit.",
            },
            {
                "id": "q3",
                "type": "true_false",
                "prompt": "Only IT staff need to understand " + topic + ".",
                "options": ["True", "False"],
                "correct": [1],
                "explanation": "Everyone in scope benefits from awareness.",
            },
        ]
        return {
            "kind": kind,
            "title": title,
            "body": None,
            "questions": questions,
            "level": level,
            "persona": persona,
        }
    else:
        title = topic
        content = "# " + topic + "\n\nContent outline for " + persona + " (" + level + ").\n"

    return {
        "kind": kind,
        "title": title,
        "body": content,
        "questions": [],
        "level": level,
        "persona": persona,
    }
