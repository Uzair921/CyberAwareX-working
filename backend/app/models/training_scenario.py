import uuid
from sqlalchemy import Column, String, Text, Integer, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func
from app.database.database import Base

class TrainingScenario(Base):
    __tablename__ = "training_scenarios"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String(255), nullable=False)
    slug = Column(String(120), unique=True)
    difficulty = Column(String(30), default="beginner")
    linked_course_id = Column(String(36), nullable=True)
    estimated_min = Column(Integer, default=10)
    intro_md = Column(Text)
    success_xp = Column(Integer, default=100)
    fail_xp = Column(Integer, default=20)
    personas = Column(JSONB, default=list)
    tags = Column(JSONB, default=list)
    is_published = Column(Boolean, default=True)
    organization_id = Column(String(36), nullable=True)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

class ScenarioStep(Base):
    __tablename__ = "scenario_steps"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    scenario_id = Column(String(36), ForeignKey("training_scenarios.id", ondelete="CASCADE"), nullable=False)
    order_index = Column(Integer, default=0)
    step_type = Column(String(40), default="choice")
    title = Column(String(255))
    body_md = Column(Text)
    evidence_json = Column(JSONB, default=dict)
    choices_json = Column(JSONB, default=list)
    tool_hints = Column(JSONB, default=list)

class ScenarioAttempt(Base):
    __tablename__ = "scenario_attempts"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), nullable=False)
    scenario_id = Column(String(36), ForeignKey("training_scenarios.id", ondelete="CASCADE"), nullable=False)
    organization_id = Column(String(36), nullable=True)
    status = Column(String(30), default="in_progress")
    current_step_id = Column(String(36), nullable=True)
    score = Column(Integer, default=0)
    max_score = Column(Integer, default=0)
    xp_earned = Column(Integer, default=0)
    answers_json = Column(JSONB, default=list)
    started_at = Column(DateTime(timezone=True), server_default=func.now())
    finished_at = Column(DateTime(timezone=True), nullable=True)

class UserTrainingProfile(Base):
    __tablename__ = "user_training_profile"
    user_id = Column(String(36), primary_key=True)
    total_xp = Column(Integer, default=0)
    level = Column(Integer, default=1)
    streak_days = Column(Integer, default=0)
    badges_json = Column(JSONB, default=list)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
