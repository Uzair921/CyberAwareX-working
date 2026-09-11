"""
Multi-Source Threat Actor Collector - Working with PostgreSQL
"""
import requests
import re
import json
from datetime import datetime
from typing import List, Dict, Optional
from app.database.database import SessionLocal, engine, Base
from app.models.threat_actor import ThreatActor

class MultiSourceCollector:
    """Collect REAL threat actor data from ALL available sources"""
    
    @staticmethod
    def fetch_json(url: str) -> Optional[dict]:
        """Fetch JSON from URL"""
        try:
            headers = {'User-Agent': 'Defend Core One/1.0'}
            response = requests.get(url, timeout=15, headers=headers)
            if response.status_code == 200:
                return response.json()
            return None
        except Exception as e:
            print(f"⚠️ Error: {e}")
            return None
    
    @staticmethod
    def extract_countries(text: str) -> List[str]:
        """Extract countries from text"""
        if not text:
            return []
        
        countries = []
        text_lower = text.lower()
        
        country_map = {
            'china': 'China', 'chinese': 'China',
            'russia': 'Russia', 'russian': 'Russia',
            'iran': 'Iran', 'iranian': 'Iran',
            'north korea': 'North Korea',
            'south korea': 'South Korea',
            'vietnam': 'Vietnam', 'vietnamese': 'Vietnam',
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
            'mexico': 'Mexico',
            'taiwan': 'Taiwan',
            'hong kong': 'Hong Kong'
        }
        
        for key, country in country_map.items():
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
        
        sector_map = {
            'government': 'Government',
            'military': 'Military',
            'defense': 'Defense',
            'energy': 'Energy',
            'oil': 'Oil & Gas',
            'gas': 'Oil & Gas',
            'finance': 'Finance',
            'banking': 'Banking',
            'healthcare': 'Healthcare',
            'hospital': 'Healthcare',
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
            'gambling': 'Gambling',
            'betting': 'Gambling',
            'high-tech': 'Technology'
        }
        
        for key, sector in sector_map.items():
            if key in text_lower and sector not in sectors:
                sectors.append(sector)
        
        return sectors
    
    @staticmethod
    def extract_techniques(text: str) -> List[str]:
        """Extract MITRE techniques from description"""
        if not text:
            return []
        
        techniques = []
        pattern = r'\[([^\]]+)\]\(https://attack\.mitre\.org/techniques/([^\)]+)\)'
        matches = re.findall(pattern, text)
        
        for match in matches:
            techniques.append(f"{match[0]} ({match[1]})")
        
        return techniques
    
    @staticmethod
    def extract_malware(text: str) -> List[str]:
        """Extract malware from description"""
        if not text:
            return []
        
        malware = []
        pattern = r'\[([^\]]+)\]\(https://attack\.mitre\.org/software/([^\)]+)\)'
        matches = re.findall(pattern, text)
        
        for match in matches:
            malware.append(f"{match[0]} ({match[1]})")
        
        return malware
    
    @staticmethod
    def collect_from_mitre() -> List[Dict]:
        """Collect from MITRE ATT&CK"""
        print("📡 Fetching from MITRE ATT&CK...")
        data = MultiSourceCollector.fetch_json(
            'https://raw.githubusercontent.com/mitre/cti/master/enterprise-attack/enterprise-attack.json'
        )
        
        if not data:
            return []
        
        actors = []
        for obj in data.get('objects', []):
            if obj.get('type') == 'intrusion-set':
                desc = obj.get('description', '')
                name = obj.get('name', '')
                
                actor = {
                    'source': 'mitre',
                    'name': name,
                    'mitre_id': obj.get('id', ''),
                    'aliases': obj.get('aliases', []),
                    'description': desc,
                    'origin': 'Unknown',
                    'techniques': MultiSourceCollector.extract_techniques(desc),
                    'associated_malware': MultiSourceCollector.extract_malware(desc),
                    'target_countries': MultiSourceCollector.extract_countries(desc),
                    'target_sectors': MultiSourceCollector.extract_sectors(desc)
                }
                
                # Set origin from countries
                for country in ['China', 'Russia', 'Iran', 'North Korea', 'Vietnam', 'Turkey']:
                    if country in actor['target_countries']:
                        actor['origin'] = country
                        break
                
                actors.append(actor)
        
        print(f"✅ Collected {len(actors)} actors from MITRE")
        return actors
    
    @staticmethod
    def collect_from_malpedia() -> List[Dict]:
        """Collect from Malpedia"""
        print("📡 Fetching from Malpedia...")
        data = MultiSourceCollector.fetch_json(
            'https://malpedia.caad.fkie.fraunhofer.de/api/actors/'
        )
        
        if not data:
            return []
        
        actors = []
        for actor_id, actor_data in data.items():
            if actor_id.startswith('apt-') or actor_id.startswith('threat-'):
                desc = actor_data.get('description', '')
                actor = {
                    'source': 'malpedia',
                    'name': actor_data.get('name', actor_id),
                    'aliases': actor_data.get('aliases', []),
                    'description': desc,
                    'origin': actor_data.get('country', 'Unknown'),
                    'associated_malware': actor_data.get('associated_malware', []),
                    'target_countries': MultiSourceCollector.extract_countries(desc),
                    'target_sectors': MultiSourceCollector.extract_sectors(desc)
                }
                actors.append(actor)
        
        print(f"✅ Collected {len(actors)} actors from Malpedia")
        return actors
    
    @staticmethod
    def collect_from_otx() -> List[Dict]:
        """Collect from AlienVault OTX"""
        print("📡 Fetching from AlienVault OTX...")
        data = MultiSourceCollector.fetch_json(
            'https://otx.alienvault.com/api/v1/pulses/public?limit=100'
        )
        
        if not data:
            return []
        
        actors = []
        for pulse in data.get('results', []):
            name = pulse.get('name', '')
            desc = pulse.get('description', '')
            tags = ' '.join(pulse.get('tags', []))
            
            if 'APT' in name or 'threat' in name.lower() or 'group' in name.lower():
                combined = f"{desc} {tags}"
                actor = {
                    'source': 'otx',
                    'name': name,
                    'description': desc,
                    'tags': pulse.get('tags', []),
                    'indicator_count': len(pulse.get('indicators', [])),
                    'target_countries': MultiSourceCollector.extract_countries(combined),
                    'target_sectors': MultiSourceCollector.extract_sectors(combined)
                }
                actors.append(actor)
        
        print(f"✅ Collected {len(actors)} actors from OTX")
        return actors
    
    @staticmethod
    def aggregate_all() -> int:
        """Aggregate data from ALL sources into database"""
        
        # Ensure table exists
        Base.metadata.create_all(bind=engine)
        
        # Collect from all sources
        all_actors = []
        
        # MITRE (primary source)
        mitre_actors = MultiSourceCollector.collect_from_mitre()
        all_actors.extend(mitre_actors)
        
        # Malpedia
        malpedia_actors = MultiSourceCollector.collect_from_malpedia()
        all_actors.extend(malpedia_actors)
        
        # OTX
        otx_actors = MultiSourceCollector.collect_from_otx()
        all_actors.extend(otx_actors)
        
        print(f"\n📊 Total collected: {len(all_actors)} actors from all sources")
        
        db = SessionLocal()
        saved = 0
        
        try:
            for actor_data in all_actors:
                if not actor_data.get('name'):
                    continue
                
                # Try to find existing by name
                existing = db.query(ThreatActor).filter(
                    ThreatActor.name.ilike(f"%{actor_data.get('name', '')}%")
                ).first()
                
                if existing:
                    # Update existing
                    source = actor_data.get('source', 'unknown')
                    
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
                    
                    if source not in existing.sources:
                        existing.sources = list(set(existing.sources + [source]))
                    
                    existing.last_updated = datetime.now()
                else:
                    # Create new
                    new_actor = ThreatActor(
                        name=actor_data.get('name', ''),
                        mitre_id=actor_data.get('mitre_id', ''),
                        aliases=actor_data.get('aliases', []),
                        description=actor_data.get('description', ''),
                        origin=actor_data.get('origin', 'Unknown'),
                        threat_type='APT',
                        status=actor_data.get('status', 'Active'),
                        techniques=actor_data.get('techniques', []),
                        technique_count=len(actor_data.get('techniques', [])),
                        target_countries=actor_data.get('target_countries', []),
                        target_count=len(actor_data.get('target_countries', [])),
                        target_sectors=actor_data.get('target_sectors', []),
                        associated_malware=actor_data.get('associated_malware', []),
                        malware_count=len(actor_data.get('associated_malware', [])),
                        sources=[actor_data.get('source', 'unknown')],
                        raw_mitre_data=actor_data if actor_data.get('source') == 'mitre' else {}
                    )
                    db.add(new_actor)
                
                saved += 1
                if saved % 50 == 0:
                    print(f"📊 Processed {saved} actors...")
                    db.commit()
            
            db.commit()
            print(f"\n✅ Aggregated {saved} threat actors from ALL sources")
            return saved
            
        except Exception as e:
            print(f"❌ Aggregation error: {e}")
            db.rollback()
            return 0
        finally:
            db.close()
