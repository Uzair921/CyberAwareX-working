"""Launch campaigns whose scheduled_at <= now. Cron: * * * * * cd backend && venv/bin/python scripts/process_scheduled_campaigns.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from datetime import datetime, timezone
from app.database.database import SessionLocal
from app.models.campaign import Campaign
from app.models.campaign_recipient import CampaignRecipient
import secrets

def main():
    db = SessionLocal()
    now = datetime.now(timezone.utc)
    due = (
        db.query(Campaign)
        .filter(Campaign.status == "scheduled")
        .filter(Campaign.scheduled_at != None)
        .filter(Campaign.scheduled_at <= now)
        .all()
    )
    for c in due:
        rows = db.query(CampaignRecipient).filter(CampaignRecipient.campaign_id == c.id).all()
        for r in rows:
            if r.status == "pending" or not r.sent_at:
                if not r.tracking_token:
                    r.tracking_token = secrets.token_urlsafe(24)
                r.status = "sent"
                r.sent_at = now
        c.status = "in_progress"
        if hasattr(c, "launched_at"):
            c.launched_at = now
        print("launched", c.id, c.name)
    db.commit()
    db.close()

if __name__ == "__main__":
    main()
