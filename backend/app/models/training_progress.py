import uuid
from sqlalchemy import Column, String, Text, Integer, Boolean, DateTime, Numeric, JSON, UniqueConstraint
from sqlalchemy.sql import func
from app.database.database import Base

class LearningPath(Base):
    __tablename__ = "learning_paths"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), nullable=True)
    title = Column(String(255), nullable=False)
    description = Column(Text)
    audience = Column(String(50), default="employee")
    difficulty = Column(String(20), default="beginner")
    course_ids = Column(JSON, default=list)
    is_published = Column(Boolean, default=True)
    created_by = Column(String(36))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

class CourseEnrollment(Base):
    __tablename__ = "course_enrollments"
    __table_args__ = (UniqueConstraint("user_id", "course_id", name="uq_user_course"),)
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), nullable=False, index=True)
    course_id = Column(String(36), nullable=False, index=True)
    organization_id = Column(String(36))
    status = Column(String(30), default="assigned")  # assigned|in_progress|completed
    progress_percent = Column(Integer, default=0)
    score = Column(Numeric(5, 2))
    started_at = Column(DateTime(timezone=True))
    completed_at = Column(DateTime(timezone=True))
    assigned_by = Column(String(36))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class SafetyAssessment(Base):
    __tablename__ = "safety_assessments"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), nullable=False, index=True)
    organization_id = Column(String(36))
    overall_score = Column(Numeric(5, 2))
    domain_scores = Column(JSON, default=dict)
    answers_json = Column(JSON, default=list)
    recommended_path_id = Column(String(36))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class TrainingCertificate(Base):
    __tablename__ = "training_certificates"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), nullable=False, index=True)
    course_id = Column(String(36))
    path_id = Column(String(36))
    title = Column(String(255), nullable=False)
    score = Column(Numeric(5, 2))
    certificate_code = Column(String(64), unique=True, index=True)
    issued_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True))
    meta_json = Column(JSON, default=dict)

class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), nullable=False)
    quiz_id = Column(String(36))
    course_id = Column(String(36))
    score = Column(Numeric(5, 2))
    passed = Column(Boolean, default=False)
    answers_json = Column(JSON, default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
