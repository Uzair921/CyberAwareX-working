"""
MITRE ATT&CK Integration - Fetch REAL APT group data from MITRE
"""
import requests
import json
import re
from datetime import datetime
from typing import List, Dict, Optional
from sqlalchemy.orm import Session
from app.database.database import SessionLocal
from app.models.apt import APTGroup

class MITREService:
    """Fetch REAL APT group data from MITRE ATT&CK CTI"""
    
    # MITRE CTI API - Official STIX 2.1 data
    MITRE_API = "https://raw.githubusercontent.com/mitre/cti/master/enterprise-attack/enterprise-attack.json"
    
    @staticmethod
    def fetch_apt_groups() -> List[Dict]:
        """Fetch ALL APT groups from MITRE ATT&CK with complete data"""
        try:
            print("📡 Fetching from MITRE CTI...")
            response = requests.get(MITREService.MITRE_API, timeout=30)
            
            if response.status_code != 200:
                print(f"❌ MITRE API error: {response.status_code}")
                return []
            
            data = response.json()
            groups = []
            
            # Process ALL intrusion-set objects (APT groups)
            for obj in data.get('objects', []):
                if obj.get('type') == 'intrusion-set':
                    # Extract ALL available data
                    group = {
                        'id': obj.get('id'),
                        'name': obj.get('name', ''),
                        'aliases': obj.get('aliases', []),
                        'description': obj.get('description', ''),
                        'created': obj.get('created'),
                        'modified': obj.get('modified'),
                        'external_references': obj.get('external_references', []),
                        'x_mitre_aliases': obj.get('x_mitre_aliases', []),
                        'x_mitre_domains': obj.get('x_mitre_domains', []),
                        'x_mitre_attacks': [],  # Will be populated
                        'relationship_ids': []   # For techniques/tools
                    }
                    
                    # Get MITRE ATT&CK URL
                    for ref in obj.get('external_references', []):
                        if ref.get('source_name') == 'mitre-attack':
                            group['mitre_url'] = ref.get('url')
                            group['external_id'] = ref.get('external_id')
                    
                    groups.append(group)
            
            print(f"✅ Found {len(groups)} APT groups from MITRE")
            return groups
            
        except Exception as e:
            print(f"❌ Error fetching MITRE data: {e}")
            return []
    
    @staticmethod
    def fetch_relationships() -> Dict:
        """Fetch relationships between groups and techniques/tools"""
        try:
            print("📡 Fetching relationships from MITRE...")
            response = requests.get(MITREService.MITRE_API, timeout=30)
            
            if response.status_code != 200:
                return {}
            
            data = response.json()
            relationships = {}
            
            for obj in data.get('objects', []):
                if obj.get('type') == 'relationship':
                    source_ref = obj.get('source_ref', '')
                    target_ref = obj.get('target_ref', '')
                    rel_type = obj.get('relationship_type', '')
                    
                    if 'intrusion-set' in source_ref:
                        if source_ref not in relationships:
                            relationships[source_ref] = {
                                'techniques': [],
                                'software': [],
                                'campaigns': []
                            }
                        
                        if rel_type == 'uses':
                            if 'attack-pattern' in target_ref:
                                relationships[source_ref]['techniques'].append(target_ref)
                            elif 'malware' in target_ref or 'tool' in target_ref:
                                relationships[source_ref]['software'].append(target_ref)
                        elif rel_type == 'targets':
                            if 'campaign' in target_ref:
                                relationships[source_ref]['campaigns'].append(target_ref)
            
            print(f"✅ Found relationships for {len(relationships)} groups")
            return relationships
            
        except Exception as e:
            print(f"❌ Error fetching relationships: {e}")
            return {}
    
    @staticmethod
    def extract_techniques_from_description(description: str) -> List[str]:
        """Extract technique references from description text"""
        if not description:
            return []
        
        techniques = []
        # Pattern: [Technique Name](https://attack.mitre.org/techniques/TXXXX)
        pattern = r'\[([^\]]+)\]\(https://attack\.mitre\.org/techniques/([^\)]+)\)'
        matches = re.findall(pattern, description)
        
        for match in matches:
            tech_name = match[0].strip()
            tech_id = match[1].strip()
            techniques.append(f"{tech_name} ({tech_id})")
        
        return techniques
    
    @staticmethod
    def extract_software_from_description(description: str) -> List[str]:
        """Extract software/tool references from description text"""
        if not description:
            return []
        
        software = []
        # Pattern: [Tool Name](https://attack.mitre.org/software/SXXXX)
        pattern = r'\[([^\]]+)\]\(https://attack\.mitre\.org/software/([^\)]+)\)'
        matches = re.findall(pattern, description)
        
        for match in matches:
            tool_name = match[0].strip()
            tool_id = match[1].strip()
            software.append(f"{tool_name} ({tool_id})")
        
        return software
    
    @staticmethod
    def extract_industries_from_description(description: str) -> List[str]:
        """Extract target industries from description text"""
        if not description:
            return []
        
        industries = []
        desc_lower = description.lower()
        
        # Industry keywords mapping
        industry_map = {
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
            'bank': 'Banking',
            'healthcare': 'Healthcare',
            'hospital': 'Healthcare',
            'health': 'Healthcare',
            'technology': 'Technology',
            'tech': 'Technology',
            'telecommunications': 'Telecommunications',
            'telecom': 'Telecommunications',
            'media': 'Media',
            'journalist': 'Media',
            'news': 'Media',
            'ngo': 'NGO',
            'humanitarian': 'Humanitarian',
            'aid': 'Humanitarian',
            'cryptocurrency': 'Cryptocurrency',
            'crypto': 'Cryptocurrency',
            'gaming': 'Gaming',
            'entertainment': 'Entertainment',
            'aerospace': 'Aerospace',
            'aviation': 'Aerospace',
            'think tank': 'Think Tank',
            'research': 'Research',
            'academic': 'Academic',
            'education': 'Education',
            'mining': 'Mining',
            'manufacturing': 'Manufacturing',
            'pharmaceutical': 'Pharmaceutical',
            'retail': 'Retail',
            'e-commerce': 'E-Commerce'
        }
        
        for keyword, industry in industry_map.items():
            if keyword in desc_lower and industry not in industries:
                industries.append(industry)
        
        return industries
    
    @staticmethod
    def sync_to_database():
        """Sync ALL MITRE data to database - COMPLETE REAL DATA"""
        db = SessionLocal()
        
        try:
            # Fetch groups and relationships
            groups_data = MITREService.fetch_apt_groups()
            relationships = MITREService.fetch_relationships()
            
            if not groups_data:
                print("❌ No data to sync")
                return 0
            
            synced = 0
            
            for g_data in groups_data:
                # Check if exists
                existing = db.query(APTGroup).filter(
                    APTGroup.mitre_id == g_data['id']
                ).first()
                
                # Extract real data from description
                description = g_data.get('description', '')
                techniques = MITREService.extract_techniques_from_description(description)
                software = MITREService.extract_software_from_description(description)
                industries = MITREService.extract_industries_from_description(description)
                
                # Determine origin from description
                origin = "Unknown"
                desc_lower = description.lower()
                if "china" in desc_lower or "chinese" in desc_lower:
                    origin = "China"
                elif "russia" in desc_lower or "russian" in desc_lower:
                    origin = "Russia"
                elif "iran" in desc_lower or "iranian" in desc_lower:
                    origin = "Iran"
                elif "north korea" in desc_lower:
                    origin = "North Korea"
                elif "vietnam" in desc_lower:
                    origin = "Vietnam"
                elif "turkey" in desc_lower:
                    origin = "Turkey"
                elif "ukraine" in desc_lower:
                    origin = "Ukraine"
                
                # Get aliases from multiple sources
                aliases = g_data.get('aliases', [])
                x_aliases = g_data.get('x_mitre_aliases', [])
                all_aliases = list(set(aliases + x_aliases))
                if not all_aliases:
                    all_aliases = [g_data.get('name')]
                
                if existing:
                    # UPDATE with real data
                    existing.name = g_data.get('name', '')
                    existing.aliases = all_aliases
                    existing.description = description
                    existing.origin = origin
                    existing.status = "Active"  # MITRE doesn't provide status
                    existing.techniques = techniques
                    existing.software = software
                    existing.target_industries = industries
                    existing.last_sync = datetime.now()
                    synced += 1
                else:
                    # CREATE new
                    new_group = APTGroup(
                        mitre_id=g_data.get('id'),
                        name=g_data.get('name', ''),
                        aliases=all_aliases,
                        description=description,
                        origin=origin,
                        status="Active",
                        techniques=techniques,
                        software=software,
                        target_industries=industries,
                        motivation=[],
                        last_sync=datetime.now()
                    )
                    db.add(new_group)
                    synced += 1
                
                if synced % 50 == 0:
                    print(f"📊 Processed {synced} groups...")
            
            db.commit()
            print(f"\n✅ Synced {synced} APT groups with REAL MITRE data")
            return synced
            
        except Exception as e:
            print(f"❌ Sync error: {e}")
            db.rollback()
            return 0
        finally:
            db.close()

# For direct execution
if __name__ == "__main__":
    MITREService.sync_to_database()
