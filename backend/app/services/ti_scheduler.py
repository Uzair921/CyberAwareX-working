"""Threat intel auto-fetch scheduler — interval from threat_intel_settings."""
from __future__ import annotations
import asyncio
import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger("ti_scheduler")
_task: Optional[asyncio.Task] = None
_stop = asyncio.Event()

def _get_settings(db):
    from app.models.threat_intel_settings import ThreatIntelSettings
    row = db.query(ThreatIntelSettings).first()
    if not row:
        row = ThreatIntelSettings(
            id=str(uuid.uuid4()),
            auto_fetch_enabled=True,
            interval_minutes=60,
        )
        db.add(row)
        db.commit()
        db.refresh(row)
    return row

async def run_fetch_once(db=None):
    """Call existing ThreatIntelService fetch; update last_fetch_*."""
    from app.database.database import SessionLocal
    close = False
    if db is None:
        db = SessionLocal()
        close = True
    try:
        s = _get_settings(db)
        try:
            # Prefer existing service methods in your codebase
            from app.services.threat_intel_service import ThreatIntelService
            result = await ThreatIntelService.fetch_all_threat_data(db)
            s.last_fetch_at = datetime.now(timezone.utc)
            s.last_fetch_status = "success"
            s.last_fetch_message = str(result)[:500]
            db.commit()
            return result
        except Exception as e:
            s.last_fetch_at = datetime.now(timezone.utc)
            s.last_fetch_status = "error"
            s.last_fetch_message = str(e)[:500]
            db.commit()
            logger.exception("TI fetch failed")
            raise
    finally:
        if close:
            db.close()

async def _loop():
    from app.database.database import SessionLocal
    while not _stop.is_set():
        db = SessionLocal()
        try:
            s = _get_settings(db)
            mins = max(5, int(s.interval_minutes or 60))  # min 5 minutes
            if s.auto_fetch_enabled:
                try:
                    await run_fetch_once(db)
                except Exception:
                    pass
            else:
                logger.info("TI auto-fetch disabled")
        finally:
            db.close()
        try:
            await asyncio.wait_for(_stop.wait(), timeout=mins * 60)
        except asyncio.TimeoutError:
            pass

def start_scheduler():
    global _task
    if _task and not _task.done():
        return
    _stop.clear()
    _task = asyncio.create_task(_loop())
    logger.info("TI scheduler started")

def stop_scheduler():
    _stop.set()
