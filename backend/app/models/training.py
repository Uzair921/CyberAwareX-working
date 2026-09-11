import uuid
from sqlalchemy import Column, String, Text, Integer, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func
from app.database.database import Base

class TrainingAsset(Base):
    __tablename__ = "training_assets"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=True, index=True)
    title = Column(String(500), nullable=False)
    asset_type = Column(String(30), default="note")
    body = Column(Text, nullable=True)
    file_url = Column(String(1000), nullable=True)
    external_url = Column(String(1000), nullable=True)
    level = Column(String(20), default="beginner")
    personas = Column(JSONB, default=list)
    tags = Column(JSONB, default=list)
    duration_minutes = Column(Integer, default=5)
    is_published = Column(Boolean, default=True)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

class TrainingCourse(Base):
    __tablename__ = "training_courses"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=True, index=True)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    level = Column(String(20), default="beginner")
    personas = Column(JSONB, default=list)
    category = Column(String(100), nullable=True)
    is_mandatory = Column(Boolean, default=False)
    pass_percent = Column(Integer, default=70)
    duration_minutes = Column(Integer, default=30)
    renewal_days = Column(Integer, nullable=True)
    is_published = Column(Boolean, default=True)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

class TrainingCourseModule(Base):
    __tablename__ = "training_course_modules"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    course_id = Column(String(36), ForeignKey("training_courses.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(255), nullable=False)
    sort_order = Column(Integer, default=0)
    asset_ids = Column(JSONB, default=list)

class TrainingQuiz(Base):
    __tablename__ = "training_quizzes"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=True)
    title = Column(String(500), nullable=False)
    course_id = Column(String(36), nullable=True)
    pass_percent = Column(Integer, default=70)
    time_limit_minutes = Column(Integer, nullable=True)
    max_attempts = Column(Integer, default=3)
    questions = Column(JSONB, default=list)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class TrainingAssignment(Base):
    __tablename__ = "training_assignments"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=True)
    course_id = Column(String(36), ForeignKey("training_courses.id", ondelete="CASCADE"), nullable=False)
    target_type = Column(String(20), default="user")
    target_ids = Column(JSONB, default=list)
    due_at = Column(DateTime(timezone=True), nullable=True)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class TrainingProgress(Base):
    __tablename__ = "training_progress"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), nullable=False, index=True)
    course_id = Column(String(36), ForeignKey("training_courses.id", ondelete="CASCADE"), nullable=False)
    organization_id = Column(String(36), nullable=True)
    status = Column(String(20), default="not_started")
    progress_percent = Column(Integer, default=0)
    score = Column(Integer, nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)

class TrainingQuizAttempt(Base):
    __tablename__ = "training_quiz_attempts"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    quiz_id = Column(String(36), ForeignKey("training_quizzes.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String(36), nullable=False)
    score = Column(Integer, default=0)
    passed = Column(Boolean, default=False)
    answers = Column(JSONB, default=dict)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
