"""
APT Sync - Synchronize APT data from multiple sources
"""
from app.database.database import SessionLocal
from app.models.apt import APTGroup
from app.models.threat_intel import ThreatIncident
from app.services.mitre_service import MITREService
from datetime import datetime
import json

class APTSyncService:
    
    @staticmethod
    def sync_from_mitre():
        """Sync APT groups from MITRE ATT&CK"""
        db = SessionLocal()
        
        try:
            groups = MITREService.fetch_apt_groups()
            print(f"📊 Fetched {len(groups)} APT groups from MITRE")
            
            synced = 0
            for g in groups:
                # Check if already exists
                existing = db.query(APTGroup).filter(
                    APTGroup.mitre_id == g.get('id')
                ).first()
                
                if existing:
                    # Update existing
                    existing.name = g.get('name')
                    existing.aliases = g.get('aliases', [])
                    existing.description = g.get('description', '')
                    existing.last_sync = datetime.now()
                    synced += 1
                else:
                    # Create new
                    new_group = APTGroup(
                        mitre_id=g.get('id'),
                        name=g.get('name'),
                        aliases=g.get('aliases', []),
                        description=g.get('description', ''),
                        last_sync=datetime.now()
                    )
                    db.add(new_group)
                    synced += 1
            
            db.commit()
            print(f"✅ Synced {synced} APT groups from MITRE")
            return synced
            
        except Exception as e:
            print(f"❌ Error syncing MITRE: {e}")
            db.rollback()
            return 0
        finally:
            db.close()
    
    @staticmethod
    def sync_from_otx():
        """Extract APT data from AlienVault OTX incidents"""
        db = SessionLocal()
        
        try:
            # Get OTX incidents with APT keywords
            apt_keywords = ['APT', 'Fancy Bear', 'Cozy Bear', 'Lazarus', 
                            'Winnti', 'Armored Likho', 'ScarCruft', 
                            'Gamaredon', 'LockBit', 'UNC']
            
            incidents = db.query(ThreatIncident).filter(
                ThreatIncident.source == "AlienVault OTX"
            ).all()
            
            # Extract APT names from incidents
            apt_groups = {}
            for inc in incidents:
                title = inc.title or ''
                desc = inc.description or ''
                for kw in apt_keywords:
                    if kw.lower() in (title + desc).lower():
                        if kw not in apt_groups:
                            apt_groups[kw] = []
                        apt_groups[kw].append({
                            'title': inc.title,
                            'date': inc.published_date,
                            'iocs': len(inc.indicators) if inc.indicators else 0
                        })
            
            print(f"📊 Found {len(apt_groups)} APT groups from OTX data")
            return apt_groups
            
        except Exception as e:
            print(f"❌ Error syncing OTX: {e}")
            return {}
        finally:
            db.close()

def sync_apt_data():
    """Main function to sync APT data"""
    print("🔄 Starting APT data sync...")
    print("-" * 40)
    
    # Sync from MITRE
    mitre_count = APTSyncService.sync_from_mitre()
    
    # Sync from OTX
    otx_data = APTSyncService.sync_from_otx()
    
    print("-" * 40)
    print(f"✅ Sync complete: {mitre_count} groups from MITRE, {len(otx_data)} groups from OTX")
    
    return {
        'mitre_count': mitre_count,
        'otx_groups': len(otx_data)
    }
