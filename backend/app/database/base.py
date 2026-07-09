# This file re-exports the single shared Base from database.py
# so that all models (regardless of which file they import from)
# register on the SAME SQLAlchemy metadata registry.
from app.database.database import Base

__all__ = ["Base"]
