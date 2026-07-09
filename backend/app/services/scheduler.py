"""
Scheduled Tasks - Auto sync APT data from MITRE
"""
import threading
import time
from datetime import datetime
from app.services.mitre_service import MITREService

# Simple scheduler without external dependencies
class SimpleScheduler:
    def __init__(self):
        self.running = False
        self.thread = None
        self.interval_hours = 6

    def start(self):
        """Start the scheduler in background thread"""
        if self.running:
            return
        
        self.running = True
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()
        print(f"🔄 Scheduler started - APT data will sync every {self.interval_hours} hours")
        
        # Run initial sync
        self._sync_now()

    def stop(self):
        """Stop the scheduler"""
        self.running = False
        if self.thread:
            self.thread.join(timeout=2)
        print("🔄 Scheduler stopped")

    def _run(self):
        """Main scheduler loop"""
        while self.running:
            time.sleep(self.interval_hours * 3600)
            if self.running:
                self._sync_now()

    def _sync_now(self):
        """Execute sync"""
        try:
            print(f"🔄 [{datetime.now()}] Starting scheduled APT sync...")
            count = MITREService.sync_to_database()
            print(f"✅ [{datetime.now()}] Sync complete: {count} groups updated")
        except Exception as e:
            print(f"❌ [{datetime.now()}] Sync error: {e}")

# Global scheduler instance
scheduler = SimpleScheduler()

def start_scheduler():
    """Start the background scheduler"""
    scheduler.start()

def stop_scheduler():
    """Stop the background scheduler"""
    scheduler.stop()

def sync_apt_data():
    """Manual sync function (for testing)"""
    return MITREService.sync_to_database()
