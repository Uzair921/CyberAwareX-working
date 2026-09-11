import uuid
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.user import User
from app.utils.security import get_current_active_user
from app.models.training_scenario import (
    TrainingScenario, ScenarioStep, ScenarioAttempt, UserTrainingProfile
)


def _next_course_payload(db: Session, scenario) -> Optional[dict]:
    cid = getattr(scenario, "linked_course_id", None)
    if not cid:
        # fallback: match by title keyword
        try:
            from app.models.training import TrainingCourse
        except Exception:
            try:
                from app.models.training_course import TrainingCourse
            except Exception:
                TrainingCourse = None
        if TrainingCourse is None:
            return None
        title = (getattr(scenario, "title", "") or "").lower()
        q = db.query(TrainingCourse)
        if "phish" in title:
            row = q.filter(TrainingCourse.title.ilike("%phish%")).first()
        elif "password" in title or "mfa" in title:
            row = q.filter(TrainingCourse.title.ilike("%password%") | TrainingCourse.title.ilike("%mfa%")).first()
        else:
            row = q.first()
        if not row:
            return None
        return {"id": row.id, "title": row.title, "reason": "Recommended after this scenario"}
    try:
        from app.models.training import TrainingCourse
        row = db.query(TrainingCourse).filter(TrainingCourse.id == cid).first()
        if row:
            return {"id": row.id, "title": row.title, "reason": "Linked course for this scenario"}
    except Exception:
        pass
    return {"id": cid, "title": None, "reason": "Linked course"}

router = APIRouter(prefix="/api/v1/training/scenarios", tags=["Training Scenarios"])


def _level(xp: int) -> int:
    return max(1, 1 + xp // 200)


def _profile(db: Session, user_id: str) -> UserTrainingProfile:
    p = db.query(UserTrainingProfile).filter(UserTrainingProfile.user_id == user_id).first()
    if not p:
        p = UserTrainingProfile(user_id=user_id, total_xp=0, level=1, badges_json=[])
        db.add(p)
        db.commit()
        db.refresh(p)
    return p


def _sc_out(s: TrainingScenario, steps: Optional[List[ScenarioStep]] = None, hide_answers: bool = True):
    out = {
        "id": s.id,
        "title": s.title,
        "slug": s.slug,
        "difficulty": s.difficulty,
        "estimated_min": s.estimated_min,
        "intro_md": s.intro_md,
        "success_xp": s.success_xp,
        "personas": s.personas or [],
        "tags": s.tags or [],
    }
    if steps is not None:
        out["steps"] = []
        for st in sorted(steps, key=lambda x: x.order_index):
            choices = st.choices_json or []
            if hide_answers:
                choices = [{"id": c.get("id"), "label": c.get("label")} for c in choices]
            out["steps"].append({
                "id": st.id,
                "order_index": st.order_index,
                "step_type": st.step_type,
                "title": st.title,
                "body_md": st.body_md,
                "evidence": st.evidence_json or {},
                "choices": choices,
                "tool_hints": st.tool_hints or [],
            })
    return out


@router.get("")
@router.get("/")
def list_scenarios(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    rows = (
        db.query(TrainingScenario)
        .filter(TrainingScenario.is_published == True)
        .order_by(TrainingScenario.title)
        .all()
    )
    return {"scenarios": [_sc_out(s) for s in rows], "total": len(rows)}


@router.get("/user/profile")
@router.get("/user/profile/")
def training_user_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    p = _profile(db, str(current_user.id))
    recent = (
        db.query(ScenarioAttempt)
        .filter(ScenarioAttempt.user_id == str(current_user.id))
        .order_by(ScenarioAttempt.started_at.desc())
        .limit(10)
        .all()
    )
    return {
        "total_xp": p.total_xp,
        "level": p.level,
        "streak_days": p.streak_days,
        "badges": p.badges_json or [],
        "attempts": [
            {
                "id": a.id,
                "scenario_id": a.scenario_id,
                "status": a.status,
                "score": a.score,
                "max_score": a.max_score,
                "xp_earned": a.xp_earned,
            }
            for a in recent
        ],
    }



@router.get("/{scenario_id}/next-course")
@router.get("/{scenario_id}/next-course/")
def scenario_next_course(
    scenario_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    s = db.query(TrainingScenario).filter(TrainingScenario.id == scenario_id).first()
    if not s:
        raise HTTPException(404, "Scenario not found")
    return {"scenario_id": scenario_id, "next_course": _next_course_payload(db, s)}


@router.get("/{scenario_id}")
def get_scenario(
    scenario_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    s = db.query(TrainingScenario).filter(TrainingScenario.id == scenario_id).first()
    if not s:
        raise HTTPException(404, "Scenario not found")
    steps = db.query(ScenarioStep).filter(ScenarioStep.scenario_id == s.id).all()
    return _sc_out(s, steps, hide_answers=True)


@router.post("/{scenario_id}/start")
@router.post("/{scenario_id}/start/")
def start_attempt(
    scenario_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    s = db.query(TrainingScenario).filter(TrainingScenario.id == scenario_id).first()
    if not s:
        raise HTTPException(404, "Scenario not found")
    steps = (
        db.query(ScenarioStep)
        .filter(ScenarioStep.scenario_id == s.id)
        .order_by(ScenarioStep.order_index)
        .all()
    )
    if not steps:
        raise HTTPException(400, "Scenario has no steps")
    max_score = 10 * len(steps)
    att = ScenarioAttempt(
        id=str(uuid.uuid4()),
        user_id=str(current_user.id),
        scenario_id=s.id,
        organization_id=getattr(current_user, "organization_id", None),
        status="in_progress",
        current_step_id=steps[0].id,
        score=0,
        max_score=max_score,
        answers_json=[],
    )
    db.add(att)
    db.commit()
    db.refresh(att)
    return {
        "attempt_id": att.id,
        "status": att.status,
        "current_step_id": att.current_step_id,
        "score": att.score,
        "max_score": att.max_score,
        "scenario": _sc_out(s, steps, hide_answers=True),
    }


class AnswerBody(BaseModel):
    attempt_id: str
    step_id: str
    choice_id: str


@router.post("/{scenario_id}/answer")
@router.post("/{scenario_id}/answer/")
def answer_step(
    scenario_id: str,
    body: AnswerBody,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    att = (
        db.query(ScenarioAttempt)
        .filter(
            ScenarioAttempt.id == body.attempt_id,
            ScenarioAttempt.user_id == str(current_user.id),
            ScenarioAttempt.scenario_id == scenario_id,
        )
        .first()
    )
    if not att or att.status != "in_progress":
        raise HTTPException(400, "Invalid or finished attempt")

    step = (
        db.query(ScenarioStep)
        .filter(ScenarioStep.id == body.step_id, ScenarioStep.scenario_id == scenario_id)
        .first()
    )
    if not step:
        raise HTTPException(404, "Step not found")

    choices = step.choices_json or []
    chosen = next((c for c in choices if c.get("id") == body.choice_id), None)
    if not chosen:
        raise HTTPException(400, "Invalid choice")

    correct = bool(chosen.get("correct"))
    feedback = chosen.get("feedback") or ("Correct." if correct else "Incorrect.")
    if correct:
        att.score = (att.score or 0) + 10

    answers = list(att.answers_json or [])
    answers.append({
        "step_id": body.step_id,
        "choice_id": body.choice_id,
        "correct": correct,
        "at": datetime.now(timezone.utc).isoformat(),
    })
    att.answers_json = answers

    steps = (
        db.query(ScenarioStep)
        .filter(ScenarioStep.scenario_id == scenario_id)
        .order_by(ScenarioStep.order_index)
        .all()
    )
    idx = next((i for i, st in enumerate(steps) if st.id == step.id), 0)
    finished = False
    next_step_id = None
    if idx + 1 < len(steps):
        next_step_id = steps[idx + 1].id
        att.current_step_id = next_step_id
    else:
        finished = True
        att.current_step_id = None
        att.finished_at = datetime.now(timezone.utc)
        s = db.query(TrainingScenario).filter(TrainingScenario.id == scenario_id).first()
        ratio = (att.score or 0) / max(att.max_score or 1, 1)
        att.status = "passed" if ratio >= 0.6 else "failed"
        xp = (s.success_xp if att.status == "passed" else s.fail_xp) if s else 20
        att.xp_earned = xp
        prof = _profile(db, str(current_user.id))
        prof.total_xp = (prof.total_xp or 0) + xp
        prof.level = _level(prof.total_xp)
        badges = list(prof.badges_json or [])
        if att.status == "passed" and "phish_hunter" not in badges:
            badges.append("phish_hunter")
            prof.badges_json = badges

    db.commit()
    db.refresh(att)
    return {
        "correct": correct,
        "feedback": feedback,
        "score": att.score,
        "max_score": att.max_score,
        "finished": finished,
        "status": att.status,
        "next_step_id": next_step_id,
        "xp_earned": att.xp_earned if finished else 0,
    }
