import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Boolean, Text, DateTime, ForeignKey
from app.database.database import Base


class ImportSession(Base):
    """A pending bulk-import session awaiting org_admin review/confirmation."""
    __tablename__ = "import_sessions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False)
    created_by = Column(String(36), ForeignKey("users.id"), nullable=False)
    status = Column(String(20), default="pending")  # "pending" | "committed" | "cancelled"
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)


class ImportStagingRow(Base):
    """A single parsed row awaiting review as part of an ImportSession."""
    __tablename__ = "import_staging_rows"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String(36), ForeignKey("import_sessions.id"), nullable=False)
    row_number = Column(Integer, nullable=False)

    full_name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    username = Column(String(255), nullable=True)

    department_name = Column(String(255), nullable=True)
    department_id = Column(String(36), nullable=True)
    department_status = Column(String(20), nullable=True)  # matched | unmatched | will_create | none

    is_existing_user = Column(Boolean, default=False)
    error = Column(Text, nullable=True)
    skip = Column(Boolean, default=False)
