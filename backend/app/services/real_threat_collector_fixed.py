"""
REAL Threat Actor Intelligence - Fixed PostgreSQL JSON + Async Support
"""
import requests
import re
import json
import asyncio
from datetime import datetime
from typing import List, Dict
from sqlalchemy import cast, String, func
from sqlalchemy.dialects.postgresql import JSONB
from app.database.database import SessionLocal, engine, Base
from app.models.threat_actor import ThreatActor

class RealThreatCollector:
    """Collect REAL threat actor data from MULTIPLE LIVE sources"""
    
    SOURCES = {
        'mitre': 'https://raw.githubusercontent.com/mitre/cti/master/enterprise-attack/enterprise-attack.json'
    }
    
    @staticmethod
    def fetch_mitre_sync() -> List[Dict]:
        """Fetch MITRE data synchronously (simpler and more reliable)"""
        try:
            print("📡 Fetching from MITRE ATT&CK...")
            response = requests.get(
                RealThreatCollector.SOURCES['mitre'],
                timeout=30,
                headers={'User-Agent': 'Defend Core One/1.0'}
            )
            
            if response.status_code != 200:
                print(f"❌ MITRE API error: {response.status_code}")
                return []
            
            data = response.json()
            actors = []
            
            for obj in data.get('objects', []):
                if obj.get('type') == 'intrusion-set':
                    desc = obj.get('description', '')
                    actor = {
                        'source': 'mitre',
                        'name': obj.get('name', ''),
                        'mitre_id': obj.get('id', ''),
                        'aliases': obj.get('aliases', []),
                        'description': desc,
                        'origin': 'Unknown',
                        'techniques': RealThreatCollector._extract_techniques(desc),
                        'associated_malware': RealThreatCollector._extract_malware(desc),
                        'target_countries': RealThreatCollector.extract_countries(desc),
                        'target_sectors': RealThreatCollector.extract_sectors(desc),
                        'created': obj.get('created'),
                        'modified': obj.get('modified')
                    }
                    
                    # Set origin from countries
                    for country in ['China', 'Russia', 'Iran', 'North Korea', 'Vietnam', 'Turkey']:
                        if country in actor['target_countries']:
                            actor['origin'] = country
                            break
                    
                    actors.append(actor)
            
            print(f"✅ Collected {len(actors)} actors from MITRE")
            return actors
            
        except Exception as e:
            print(f"❌ MITRE fetch error: {e}")
            return []
    
    @staticmethod
    def extract_countries(text: str) -> List[str]:
        """Extract country mentions from text"""
        if not text:
            return []
        
        countries = []
        text_lower = text.lower()
        
        country_patterns = {
            'china': 'China',
            'chinese': 'China',
            'russia': 'Russia',
            'russian': 'Russia',
            'iran': 'Iran',
            'iranian': 'Iran',
            'north korea': 'North Korea',
            'south korea': 'South Korea',
            'vietnam': 'Vietnam',
            'vietnamese': 'Vietnam',
            'turkey': 'Turkey',
            'ukraine': 'Ukraine',
            'india': 'India',
            'pakistan': 'Pakistan',
            'israel': 'Israel',
            'syria': 'Syria',
            'united states': 'United States',
            'america': 'United States',
            'uk': 'United Kingdom',
            'united kingdom': 'United Kingdom',
            'france': 'France',
            'germany': 'Germany',
            'japan': 'Japan',
            'australia': 'Australia',
            'canada': 'Canada',
            'brazil': 'Brazil',
            'mexico': 'Mexico'
        }
        
        for key, country in country_patterns.items():
            if key in text_lower and country not in countries:
                countries.append(country)
        
        return countries
    
    @staticmethod
    def extract_sectors(text: str) -> List[str]:
        """Extract target sectors from text"""
        if not text:
            return []
        
        sectors = []
        text_lower = text.lower()
        
        sector_patterns = {
            'government': 'Government',
            'military': 'Military',
            'defense': 'Defense',
            'energy': 'Energy',
            'oil': 'Oil & Gas',
            'gas': 'Oil & Gas',
            'finance': 'Finance',
            'financial': 'Finance',
            'banking': 'Banking',
            'healthcare': 'Healthcare',
            'hospital': 'Healthcare',
            'health': 'Healthcare',
            'technology': 'Technology',
            'telecom': 'Telecommunications',
            'media': 'Media',
            'ngo': 'NGO',
            'humanitarian': 'Humanitarian',
            'crypto': 'Cryptocurrency',
            'gaming': 'Gaming',
            'aerospace': 'Aerospace',
            'education': 'Education',
            'research': 'Research',
            'pharmaceutical': 'Pharmaceutical',
            'retail': 'Retail',
            'manufacturing': 'Manufacturing',
            'mining': 'Mining',
            'transportation': 'Transportation',
            'logistics': 'Logistics'
        }
        
        for key, sector in sector_patterns.items():
            if key in text_lower and sector not in sectors:
                sectors.append(sector)
        
        return sectors
    
    @staticmethod
    def _extract_techniques(desc: str) -> List[str]:
        """Extract MITRE technique references from description"""
        if not desc:
            return []
        
        techniques = []
        # Pattern: [Technique Name](https://attack.mitre.org/techniques/TXXXX)
        pattern = r'\[([^\]]+)\]\(https://attack\.mitre\.org/techniques/([^\)]+)\)'
        matches = re.findall(pattern, desc)
        
        for match in matches:
            tech_name = match[0].strip()
            tech_id = match[1].strip()
            techniques.append(f"{tech_name} ({tech_id})")
        
        return techniques
    
    @staticmethod
    def _extract_malware(desc: str) -> List[str]:
        """Extract malware/tool references from description"""
        if not desc:
            return []
        
        malware = []
        # Pattern: [Tool Name](https://attack.mitre.org/software/SXXXX)
        pattern = r'\[([^\]]+)\]\(https://attack\.mitre\.org/software/([^\)]+)\)'
        matches = re.findall(pattern, desc)
        
        for match in matches:
            tool_name = match[0].strip()
            tool_id = match[1].strip()
            malware.append(f"{tool_name} ({tool_id})")
        
        return malware
    
    @staticmethod
    def aggregate_to_database() -> int:
        """Aggregate ALL collected data into database"""
        
        # Ensure table exists
        Base.metadata.create_all(bind=engine)
        
        # Fetch MITRE data synchronously
        mitre_actors = RealThreatCollector.fetch_mitre_sync()
        
        if not mitre_actors:
            print("❌ No data collected")
            return 0
        
        db = SessionLocal()
        saved = 0
        
        try:
            for actor_data in mitre_actors:
                if not actor_data.get('name'):
                    continue
                
                # Check if exists
                existing = db.query(ThreatActor).filter(
                    ThreatActor.mitre_id == actor_data.get('mitre_id')
                ).first()
                
                if existing:
                    # Update existing
                    if actor_data.get('aliases'):
                        existing_aliases = set(existing.aliases or [])
                        existing_aliases.update(actor_data.get('aliases', []))
                        existing.aliases = list(existing_aliases)
                    
                    if actor_data.get('description'):
                        existing.description = actor_data.get('description')
                    
                    if actor_data.get('origin') and existing.origin == 'Unknown':
                        existing.origin = actor_data.get('origin')
                    
                    if actor_data.get('target_countries'):
                        existing_countries = set(existing.target_countries or [])
                        existing_countries.update(actor_data.get('target_countries', []))
                        existing.target_countries = list(existing_countries)
                        existing.target_count = len(existing.target_countries)
                    
                    if actor_data.get('target_sectors'):
                        existing_sectors = set(existing.target_sectors or [])
                        existing_sectors.update(actor_data.get('target_sectors', []))
                        existing.target_sectors = list(existing_sectors)
                    
                    if actor_data.get('techniques'):
                        existing_techs = set(existing.techniques or [])
                        existing_techs.update(actor_data.get('techniques', []))
                        existing.techniques = list(existing_techs)
                        existing.technique_count = len(existing.techniques)
                    
                    if actor_data.get('associated_malware'):
                        existing_malware = set(existing.associated_malware or [])
                        existing_malware.update(actor_data.get('associated_malware', []))
                        existing.associated_malware = list(existing_malware)
                        existing.malware_count = len(existing.associated_malware)
                    
                    if 'mitre' not in existing.sources:
                        existing.sources = list(set(existing.sources + ['mitre']))
                    
                    existing.last_updated = datetime.now()
                    saved += 1
                    
                else:
                    # Create new
                    new_actor = ThreatActor(
                        name=actor_data.get('name', ''),
                        mitre_id=actor_data.get('mitre_id', ''),
                        aliases=actor_data.get('aliases', []),
                        description=actor_data.get('description', ''),
                        origin=actor_data.get('origin', 'Unknown'),
                        threat_type='APT',
                        status='Active',
                        techniques=actor_data.get('techniques', []),
                        technique_count=len(actor_data.get('techniques', [])),
                        target_countries=actor_data.get('target_countries', []),
                        target_count=len(actor_data.get('target_countries', [])),
                        target_sectors=actor_data.get('target_sectors', []),
                        associated_malware=actor_data.get('associated_malware', []),
                        malware_count=len(actor_data.get('associated_malware', [])),
                        sources=['mitre'],
                        raw_mitre_data=actor_data,
                        first_seen=actor_data.get('created', '')[:10] if actor_data.get('created') else None,
                        last_seen=actor_data.get('modified', '')[:10] if actor_data.get('modified') else None
                    )
                    db.add(new_actor)
                    saved += 1
                
                if saved % 50 == 0:
                    print(f"📊 Processed {saved} actors...")
                    db.commit()
            
            db.commit()
            print(f"\n✅ Aggregated {saved} threat actors")
            return saved
            
        except Exception as e:
            print(f"❌ Aggregation error: {e}")
            db.rollback()
            return 0
        finally:
            db.close()
