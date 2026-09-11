import uuid
from typing import Optional, List, Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.user import User
from app.utils.security import get_current_active_user
from app.models.training import TrainingQuiz

router = APIRouter(prefix="/api/v1/training/quiz-bank", tags=["Training Quiz Bank"])


class QuestionIn(BaseModel):
    prompt: str
    choices: List[dict]  # [{key, label}]
    correct_key: str
    id: Optional[str] = None


class QuizCreate(BaseModel):
    title: str
    description: Optional[str] = None  # stored inside questions meta if no column
    course_id: Optional[str] = None
    pass_percent: int = 70
    questions: List[QuestionIn] = []


def _q_list(row: TrainingQuiz) -> list:
    raw = getattr(row, "questions", None) or []
    if isinstance(raw, dict):
        return raw.get("items") or raw.get("questions") or []
    return list(raw) if isinstance(raw, list) else []


def _public_quiz(row: TrainingQuiz, hide_answers: bool = True):
    qs = []
    for i, item in enumerate(_q_list(row)):
        if not isinstance(item, dict):
            continue
        qid = item.get("id") or f"q{i}"
        out = {
            "id": qid,
            "prompt": item.get("prompt") or item.get("text") or "",
            "choices": item.get("choices") or [],
            "sort_order": item.get("sort_order", i),
        }
        if not hide_answers:
            out["correct_key"] = item.get("correct_key")
        qs.append(out)
    return {
        "id": row.id,
        "title": row.title,
        "description": None,
        "course_id": getattr(row, "course_id", None),
        "pass_percent": getattr(row, "pass_percent", 70) or 70,
        "questions": qs,
        "question_count": len(qs),
    }


@router.get("/")
@router.get("")
def list_quizzes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    rows = db.query(TrainingQuiz).order_by(TrainingQuiz.created_at.desc()).limit(100).all()
    return {
        "items": [
            {
                "id": r.id,
                "title": r.title,
                "course_id": getattr(r, "course_id", None),
                "pass_percent": getattr(r, "pass_percent", 70) or 70,
                "question_count": len(_q_list(r)),
            }
            for r in rows
        ]
    }


@router.post("/")
@router.post("")
def create_quiz(
    body: QuizCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    items = []
    for i, qu in enumerate(body.questions):
        items.append({
            "id": qu.id or str(uuid.uuid4()),
            "prompt": qu.prompt,
            "choices": qu.choices,
            "correct_key": qu.correct_key,
            "sort_order": i,
        })
    kwargs = dict(
        id=str(uuid.uuid4()),
        title=body.title,
        course_id=body.course_id,
        pass_percent=body.pass_percent,
        questions=items,
        created_by=str(current_user.id),
    )
    if hasattr(TrainingQuiz, "organization_id"):
        kwargs["organization_id"] = str(getattr(current_user, "organization_id", None) or "") or None
    q = TrainingQuiz(**{k: v for k, v in kwargs.items() if hasattr(TrainingQuiz, k) or k in ("id", "title")})
    # safer assign
    q = TrainingQuiz()
    q.id = kwargs["id"]
    q.title = body.title
    if hasattr(q, "organization_id"):
        q.organization_id = kwargs.get("organization_id")
    if hasattr(q, "course_id"):
        q.course_id = body.course_id
    if hasattr(q, "pass_percent"):
        q.pass_percent = body.pass_percent
    if hasattr(q, "questions"):
        q.questions = items
    if hasattr(q, "created_by"):
        q.created_by = str(current_user.id)
    if hasattr(q, "max_attempts") and getattr(q, "max_attempts", None) is None:
        try:
            q.max_attempts = 3
        except Exception:
            pass
    db.add(q)
    db.commit()
    db.refresh(q)
    return {"id": q.id, "title": q.title}


@router.get("/{quiz_id}")
@router.get("/{quiz_id}/")
def get_quiz(
    quiz_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(TrainingQuiz).filter(TrainingQuiz.id == quiz_id).first()
    if not q:
        raise HTTPException(404, "Quiz not found")
    return _public_quiz(q, hide_answers=True)


@router.post("/{quiz_id}/grade")
@router.post("/{quiz_id}/grade/")
def grade_quiz(
    quiz_id: str,
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(TrainingQuiz).filter(TrainingQuiz.id == quiz_id).first()
    if not q:
        raise HTTPException(404, "Quiz not found")
    answers = body.get("answers") or {}
    qs = _q_list(q)
    detail = []
    ok = 0
    for i, item in enumerate(qs):
        if not isinstance(item, dict):
            continue
        qid = item.get("id") or f"q{i}"
        given = answers.get(qid) or answers.get(str(qid))
        correct = given == item.get("correct_key")
        if correct:
            ok += 1
        detail.append({"question_id": qid, "answer": given, "correct": correct})
    total = len([x for x in qs if isinstance(x, dict)]) or 1
    score = round(100.0 * ok / total, 1)
    pass_pct = getattr(q, "pass_percent", 70) or 70
    passed = score >= pass_pct

    cert = None
    enrollment = None
    course_id = getattr(q, "course_id", None)
    if passed and course_id:
        try:
            from datetime import datetime, timezone, timedelta
            import secrets
            from app.models.training_progress import CourseEnrollment, TrainingCertificate, QuizAttempt
            uid = str(current_user.id)
            try:
                db.add(QuizAttempt(
                    id=str(uuid.uuid4()),
                    user_id=uid,
                    quiz_id=quiz_id,
                    course_id=course_id,
                    score=score,
                    passed=passed,
                    answers_json=detail,
                ))
            except Exception:
                pass
            e = (
                db.query(CourseEnrollment)
                .filter(CourseEnrollment.user_id == uid, CourseEnrollment.course_id == course_id)
                .first()
            )
            if not e:
                e = CourseEnrollment(
                    id=str(uuid.uuid4()),
                    user_id=uid,
                    course_id=course_id,
                    organization_id=str(getattr(current_user, "organization_id", None) or "") or None,
                    status="in_progress",
                )
                db.add(e)
                db.flush()
            e.progress_percent = 100
            e.status = "completed"
            e.score = score
            e.completed_at = datetime.now(timezone.utc)
            enrollment = {"id": e.id, "status": e.status}
            existing = (
                db.query(TrainingCertificate)
                .filter(TrainingCertificate.user_id == uid, TrainingCertificate.course_id == course_id)
                .first()
            )
            if not existing:
                code = "DCO-" + secrets.token_hex(6).upper()
                c = TrainingCertificate(
                    id=str(uuid.uuid4()),
                    user_id=uid,
                    course_id=course_id,
                    title=f"Certificate — {q.title}",
                    score=score,
                    certificate_code=code,
                    expires_at=datetime.now(timezone.utc) + timedelta(days=365),
                    meta_json={"via": "quiz-bank"},
                )
                db.add(c)
                db.flush()
                cert = {"id": c.id, "code": c.certificate_code}
            db.commit()
        except Exception as ex:
            db.rollback()
            return {"score": score, "passed": passed, "detail": detail, "error": str(ex)}
    else:
        try:
            db.commit()
        except Exception:
            db.rollback()

    return {
        "score": score,
        "passed": passed,
        "pass_percent": pass_pct,
        "detail": detail,
        "enrollment": enrollment,
        "certificate": cert,
    }
