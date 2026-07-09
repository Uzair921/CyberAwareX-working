"""
REAL Threat Actor Intelligence - No Hardcoding, All from Live Sources
"""
import requests
import re
import json
import aiohttp
import asyncio
from datetime import datetime, timedelta
from typing import List, Dict, Optional, Set
from bs4 import BeautifulSoup
from urllib.parse import quote
from sqlalchemy.exc import ProgrammingError
from app.database.database import SessionLocal, engine, Base
from app.models.threat_actor import ThreatActor

class RealThreatCollector:
    """
    Collect REAL threat actor data from MULTIPLE LIVE sources
    NO HARDCODING - ALL DATA FETCHED REAL-TIME
    """
    
    # Live data sources
    SOURCES = {
        'mitre': 'https://raw.githubusercontent.com/mitre/cti/master/enterprise-attack/enterprise-attack.json',
        'socradar': 'https://www.socradar.io/threat-actor-database/',
        'tracker': 'https://tracker.h3x.eu/api/apt/',
        'malpedia': 'https://malpedia.caad.fkie.fraunhofer.de/api/actors/',
        'alienvault': 'https://otx.alienvault.com/api/v1/pulses/',
        'cisa': 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json'
    }
    
    @staticmethod
    async def fetch_url(session, url, headers=None):
        """Fetch URL asynchronously"""
        try:
            async with session.get(url, headers=headers or {}, timeout=30) as response:
                if response.status == 200:
                    return await response.text()
                return None
        except:
            return None
    
    @staticmethod
    async def fetch_json(session, url, headers=None):
        """Fetch and parse JSON"""
        try:
            text = await RealThreatCollector.fetch_url(session, url, headers)
            if text:
                return json.loads(text)
            return None
        except:
            return None
    
    @staticmethod
    def extract_countries_from_text(text: str) -> List[str]:
        """Extract country mentions from text - REAL TIME parsing"""
        if not text:
            return []
        
        countries = []
        text_lower = text.lower()
        
        # Common country patterns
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
            'mexico': 'Mexico',
            'saudi arabia': 'Saudi Arabia',
            'uae': 'United Arab Emirates',
            'united arab emirates': 'United Arab Emirates'
        }
        
        for key, country in country_patterns.items():
            if key in text_lower:
                if country not in countries:
                    countries.append(country)
        
        return countries
    
    @staticmethod
    def extract_sectors_from_text(text: str) -> List[str]:
        """Extract target sectors from text - REAL TIME parsing"""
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
            'petrochemical': 'Petrochemical',
            'finance': 'Finance',
            'financial': 'Finance',
            'banking': 'Banking',
            'healthcare': 'Healthcare',
            'hospital': 'Healthcare',
            'health': 'Healthcare',
            'technology': 'Technology',
            'telecom': 'Telecommunications',
            'telecommunications': 'Telecommunications',
            'media': 'Media',
            'journalism': 'Media',
            'ngo': 'NGO',
            'humanitarian': 'Humanitarian',
            'crypto': 'Cryptocurrency',
            'cryptocurrency': 'Cryptocurrency',
            'gaming': 'Gaming',
            'aerospace': 'Aerospace',
            'education': 'Education',
            'research': 'Research',
            'pharmaceutical': 'Pharmaceutical',
            'retail': 'Retail',
            'ecommerce': 'E-Commerce',
            'manufacturing': 'Manufacturing',
            'mining': 'Mining',
            'transportation': 'Transportation',
            'logistics': 'Logistics'
        }
        
        for key, sector in sector_patterns.items():
            if key in text_lower:
                if sector not in sectors:
                    sectors.append(sector)
        
        return sectors
    
    @staticmethod
    async def collect_mitre_data(session) -> List[Dict]:
        """Fetch REAL MITRE ATT&CK data"""
        print("📡 Fetching from MITRE ATT&CK...")
        data = await RealThreatCollector.fetch_json(session, RealThreatCollector.SOURCES['mitre'])
        
        if not data:
            print("❌ Failed to fetch MITRE data")
            return []
        
        actors = []
        objects = data.get('objects', [])
        
        for obj in objects:
            if obj.get('type') == 'intrusion-set':
                # Extract ALL available data
                actor = {
                    'source': 'mitre',
                    'name': obj.get('name', ''),
                    'mitre_id': obj.get('id', ''),
                    'aliases': obj.get('aliases', []),
                    'description': obj.get('description', ''),
                    'created': obj.get('created'),
                    'modified': obj.get('modified'),
                    'external_references': obj.get('external_references', []),
                    'raw_data': obj
                }
                
                # Extract techniques from description
                desc = obj.get('description', '')
                technique_pattern = r'\[([^\]]+)\]\(https://attack\.mitre\.org/techniques/([^\)]+)\)'
                tech_matches = re.findall(technique_pattern, desc)
                actor['techniques'] = [f"{name} ({id})" for name, id in tech_matches]
                
                # Extract software references
                software_pattern = r'\[([^\]]+)\]\(https://attack\.mitre\.org/software/([^\)]+)\)'
                soft_matches = re.findall(software_pattern, desc)
                actor['associated_malware'] = [f"{name} ({id})" for name, id in soft_matches]
                
                # Extract countries from description
                actor['target_countries'] = RealThreatCollector.extract_countries_from_text(desc)
                
                # Extract sectors from description
                actor['target_sectors'] = RealThreatCollector.extract_sectors_from_text(desc)
                
                # Extract origin
                actor['origin'] = "Unknown"
                for country in actor['target_countries']:
                    if country in ['China', 'Russia', 'Iran', 'North Korea', 'Vietnam', 'Turkey']:
                        actor['origin'] = country
                        break
                
                actors.append(actor)
        
        print(f"✅ Collected {len(actors)} actors from MITRE")
        return actors
    
    @staticmethod
    async def collect_otx_data(session) -> List[Dict]:
        """Fetch REAL threat data from AlienVault OTX"""
        print("📡 Fetching from AlienVault OTX...")
        
        # OTX Pulse query for APT groups
        url = "https://otx.alienvault.com/api/v1/pulses/subscribed"
        headers = {"X-OTX-API-Key": "YOUR_OTX_KEY"}  # Will use limited public access
        
        data = await RealThreatCollector.fetch_json(session, url, headers)
        
        if not data:
            print("⚠️ Using OTX public feed...")
            # Public feed without API key
            url = "https://otx.alienvault.com/api/v1/pulses/public"
            data = await RealThreatCollector.fetch_json(session, url)
        
        actors = []
        if data and 'results' in data:
            for pulse in data['results'][:100]:  # Limit for speed
                if 'APT' in pulse.get('name', '') or 'threat' in pulse.get('name', '').lower():
                    actor = {
                        'source': 'otx',
                        'name': pulse.get('name', ''),
                        'description': pulse.get('description', ''),
                        'tags': pulse.get('tags', []),
                        'indicators': len(pulse.get('indicators', [])),
                        'created': pulse.get('created'),
                        'modified': pulse.get('modified'),
                        'raw_data': pulse
                    }
                    
                    # Extract countries from description
                    desc = pulse.get('description', '') + ' ' + ' '.join(pulse.get('tags', []))
                    actor['target_countries'] = RealThreatCollector.extract_countries_from_text(desc)
                    actor['target_sectors'] = RealThreatCollector.extract_sectors_from_text(desc)
                    
                    actors.append(actor)
        
        print(f"✅ Collected {len(actors)} actors from OTX")
        return actors
    
    @staticmethod
    async def collect_malpedia_data(session) -> List[Dict]:
        """Fetch REAL malware/actor data from Malpedia"""
        print("📡 Fetching from Malpedia...")
        
        # Malpedia API for actors
        url = "https://malpedia.caad.fkie.fraunhofer.de/api/actors/"
        
        data = await RealThreatCollector.fetch_json(session, url)
        
        actors = []
        if data:
            for actor_id, actor_data in data.items():
                if actor_id.startswith('apt-') or actor_id.startswith('threat-'):
                    actor = {
                        'source': 'malpedia',
                        'name': actor_data.get('name', actor_id),
                        'aliases': actor_data.get('aliases', []),
                        'description': actor_data.get('description', ''),
                        'country': actor_data.get('country', 'Unknown'),
                        'references': actor_data.get('references', []),
                        'raw_data': actor_data
                    }
                    
                    # Extract additional data
                    desc = actor_data.get('description', '')
                    actor['target_countries'] = RealThreatCollector.extract_countries_from_text(desc)
                    actor['target_sectors'] = RealThreatCollector.extract_sectors_from_text(desc)
                    actor['origin'] = actor_data.get('country', 'Unknown')
                    
                    # Extract malware used
                    actor['associated_malware'] = actor_data.get('associated_malware', [])
                    
                    actors.append(actor)
        
        print(f"✅ Collected {len(actors)} actors from Malpedia")
        return actors
    
    @staticmethod
    async def collect_socradar_data(session) -> List[Dict]:
        """Fetch REAL data from SOCRadar"""
        print("📡 Fetching from SOCRadar...")
        
        # SOCRadar public API (limited)
        url = "https://www.socradar.io/wp-json/socradar/v1/threat-actors"
        
        data = await RealThreatCollector.fetch_json(session, url)
        
        actors = []
        if data:
            for actor_data in data:
                actor = {
                    'source': 'socradar',
                    'name': actor_data.get('name', ''),
                    'aliases': actor_data.get('aliases', []),
                    'description': actor_data.get('description', ''),
                    'origin': actor_data.get('origin', 'Unknown'),
                    'status': actor_data.get('status', 'Active'),
                    'target_countries': actor_data.get('target_countries', []),
                    'target_sectors': actor_data.get('target_sectors', []),
                    'malware_used': actor_data.get('malware', []),
                    'cves': actor_data.get('cves', []),
                    'raw_data': actor_data
                }
                
                # If no country data, try to extract
                if not actor['target_countries']:
                    actor['target_countries'] = RealThreatCollector.extract_countries_from_text(
                        actor_data.get('description', '')
                    )
                
                if not actor['target_sectors']:
                    actor['target_sectors'] = RealThreatCollector.extract_sectors_from_text(
                        actor_data.get('description', '')
                    )
                
                actors.append(actor)
        
        print(f"✅ Collected {len(actors)} actors from SOCRadar")
        return actors
    
    @staticmethod
    async def collect_all_sources() -> Dict:
        """Collect from ALL sources simultaneously"""
        async with aiohttp.ClientSession() as session:
            tasks = [
                RealThreatCollector.collect_mitre_data(session),
                RealThreatCollector.collect_otx_data(session),
                RealThreatCollector.collect_malpedia_data(session),
                RealThreatCollector.collect_socradar_data(session)
            ]
            
            results = await asyncio.gather(*tasks)
            
            return {
                'mitre': results[0],
                'otx': results[1],
                'malpedia': results[2],
                'socradar': results[3]
            }
    
    @staticmethod
    def aggregate_to_database() -> int:
        """Aggregate ALL collected data into database"""
        import asyncio
        
        # Ensure table exists
        Base.metadata.create_all(bind=engine)
        
        # Run async collection
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        all_data = loop.run_until_complete(RealThreatCollector.collect_all_sources())
        loop.close()
        
        db = SessionLocal()
        saved = 0
        
        try:
            # Process each source
            for source_name, actors in all_data.items():
                print(f"\n📊 Processing {len(actors)} actors from {source_name}...")
                
                for actor_data in actors:
                    if not actor_data.get('name'):
                        continue
                    
                    # Try to find existing by name
                    existing = db.query(ThreatActor).filter(
                        ThreatActor.name.ilike(f"%{actor_data.get('name', '')}%")
                    ).first()
                    
                    if existing:
                        # Update with new data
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
                        
                        if source_name not in existing.sources:
                            existing.sources = list(set(existing.sources + [source_name]))
                        
                        existing.last_updated = datetime.now()
                    else:
                        # Create new actor
                        new_actor = ThreatActor(
                            name=actor_data.get('name', ''),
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
                            sources=[source_name],
                            raw_mitre_data=actor_data.get('raw_data', {}) if source_name == 'mitre' else {},
                            first_seen=actor_data.get('created', '')[:10] if actor_data.get('created') else None,
                            last_seen=actor_data.get('modified', '')[:10] if actor_data.get('modified') else None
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
