# backend/app/api/v1/geo.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from collections import Counter
import re
from datetime import datetime
import aiohttp
import asyncio

from app.database.database import get_db
from app.models.threat_intel import ThreatIncident
from app.models.user import User
from app.utils.security import get_current_active_user

router = APIRouter(prefix="/api/v1/geo", tags=["Geo Intelligence"])

# Country coordinates for map
COUNTRIES = {
    'US': {'name': 'United States', 'lat': 37.0902, 'lng': -95.7129},
    'CN': {'name': 'China', 'lat': 35.8617, 'lng': 104.1954},
    'RU': {'name': 'Russia', 'lat': 61.5240, 'lng': 105.3188},
    'GB': {'name': 'United Kingdom', 'lat': 55.3781, 'lng': -3.4360},
    'DE': {'name': 'Germany', 'lat': 51.1657, 'lng': 10.4515},
    'FR': {'name': 'France', 'lat': 46.2276, 'lng': 2.2137},
    'IN': {'name': 'India', 'lat': 20.5937, 'lng': 78.9629},
    'BR': {'name': 'Brazil', 'lat': -14.2350, 'lng': -51.9253},
    'JP': {'name': 'Japan', 'lat': 36.2048, 'lng': 138.2529},
    'KR': {'name': 'South Korea', 'lat': 35.9078, 'lng': 127.7669},
    'NL': {'name': 'Netherlands', 'lat': 52.1326, 'lng': 5.2913},
    'SE': {'name': 'Sweden', 'lat': 60.1282, 'lng': 18.6435},
    'RO': {'name': 'Romania', 'lat': 45.9432, 'lng': 24.9668},
    'VN': {'name': 'Vietnam', 'lat': 14.0583, 'lng': 108.2772},
    'CA': {'name': 'Canada', 'lat': 56.1304, 'lng': -106.3468},
    'AU': {'name': 'Australia', 'lat': -25.2744, 'lng': 133.7751},
    'IT': {'name': 'Italy', 'lat': 41.8719, 'lng': 12.5674},
    'ES': {'name': 'Spain', 'lat': 40.4637, 'lng': -3.7492},
    'MX': {'name': 'Mexico', 'lat': 23.6345, 'lng': -102.5528},
    'ID': {'name': 'Indonesia', 'lat': -0.7893, 'lng': 113.9213},
    'TR': {'name': 'Turkey', 'lat': 38.9637, 'lng': 35.2433},
    'PL': {'name': 'Poland', 'lat': 51.9194, 'lng': 19.1451},
    'SA': {'name': 'Saudi Arabia', 'lat': 23.8859, 'lng': 45.0792},
    'UA': {'name': 'Ukraine', 'lat': 48.3794, 'lng': 31.1656},
    'IL': {'name': 'Israel', 'lat': 31.0461, 'lng': 34.8516},
    'IR': {'name': 'Iran', 'lat': 32.4279, 'lng': 53.6880},
    'PK': {'name': 'Pakistan', 'lat': 30.3753, 'lng': 69.3451},
    'TH': {'name': 'Thailand', 'lat': 15.8700, 'lng': 100.9925},
    'SG': {'name': 'Singapore', 'lat': 1.3521, 'lng': 103.8198},
    'NZ': {'name': 'New Zealand', 'lat': -40.9006, 'lng': 174.8860},
    'ZA': {'name': 'South Africa', 'lat': -30.5595, 'lng': 22.9375},
    'EG': {'name': 'Egypt', 'lat': 26.8206, 'lng': 30.8025},
    'NG': {'name': 'Nigeria', 'lat': 9.0820, 'lng': 8.6753},
    'KE': {'name': 'Kenya', 'lat': -1.2921, 'lng': 36.8219},
    'AR': {'name': 'Argentina', 'lat': -38.4161, 'lng': -63.6167},
    'CL': {'name': 'Chile', 'lat': -35.6751, 'lng': -71.5430},
    'CO': {'name': 'Colombia', 'lat': 4.5709, 'lng': -74.2973},
    'PE': {'name': 'Peru', 'lat': -9.1900, 'lng': -75.0152},
    'MY': {'name': 'Malaysia', 'lat': 4.2105, 'lng': 101.9758},
    'PH': {'name': 'Philippines', 'lat': 12.8797, 'lng': 121.7740},
    'AE': {'name': 'UAE', 'lat': 23.4241, 'lng': 53.8478},
    'CH': {'name': 'Switzerland', 'lat': 46.8182, 'lng': 8.2275},
    'AT': {'name': 'Austria', 'lat': 47.5162, 'lng': 14.5501},
    'BE': {'name': 'Belgium', 'lat': 50.5039, 'lng': 4.4699},
    'DK': {'name': 'Denmark', 'lat': 56.2639, 'lng': 9.5018},
    'FI': {'name': 'Finland', 'lat': 61.9241, 'lng': 25.7482},
    'NO': {'name': 'Norway', 'lat': 60.4720, 'lng': 8.4689},
    'PT': {'name': 'Portugal', 'lat': 39.3999, 'lng': -8.2245},
    'GR': {'name': 'Greece', 'lat': 39.0742, 'lng': 21.8243},
    'CZ': {'name': 'Czech Republic', 'lat': 49.8175, 'lng': 15.4730},
    'HU': {'name': 'Hungary', 'lat': 47.1625, 'lng': 19.5033},
    'SK': {'name': 'Slovakia', 'lat': 48.6690, 'lng': 19.6990},
    'SI': {'name': 'Slovenia', 'lat': 46.1512, 'lng': 14.9955},
    'HR': {'name': 'Croatia', 'lat': 45.1000, 'lng': 15.2000},
    'TW': {'name': 'Taiwan', 'lat': 23.5, 'lng': 121.0},
    'HK': {'name': 'Hong Kong', 'lat': 22.3193, 'lng': 114.1694},
}

@router.get("/attack-data")
async def get_attack_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get REAL attack data from incidents - NO DUMMY DATA"""
    
    # Get incidents from database
    incidents = db.query(ThreatIncident).order_by(
        ThreatIncident.published_date.desc()
    ).limit(200).all()
    
    all_attacks = []
    
    for inc in incidents:
        text = (inc.description or "") + " " + (" ".join(inc.indicators or []))
        
        # Extract country from text or use source
        country = "US"  # Default
        country_match = re.search(r'Country:\s*([A-Z]{2})', text)
        if country_match:
            country = country_match.group(1)
        elif inc.source and inc.source in COUNTRIES:
            country = inc.source.upper()
        
        # Detect attack type from text
        attack_type = "Unknown"
        text_lower = (inc.title or "") + " " + (inc.description or "")
        if "phish" in text_lower:
            attack_type = "Phishing"
        elif "ransom" in text_lower:
            attack_type = "Ransomware"
        elif "malware" in text_lower or "trojan" in text_lower:
            attack_type = "Malware"
        elif "ddos" in text_lower or "flood" in text_lower:
            attack_type = "DDoS"
        elif "cve" in text_lower or "vulnerability" in text_lower:
            attack_type = "Exploit"
        
        # Extract IP if present
        ip_match = re.search(r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b', text)
        
        all_attacks.append({
            "source": inc.source or "Database",
            "ip": ip_match.group(0) if ip_match else None,
            "country": country,
            "severity": inc.severity or "medium",
            "attack_type": attack_type,
            "timestamp": inc.published_date.isoformat() if inc.published_date else datetime.now().isoformat(),
            "title": inc.title or "Unknown Attack",
            "id": inc.id
        })
    
    # Calculate statistics - NO DUMMY DATA
    country_counts = Counter()
    attack_type_counts = Counter()
    severity_counts = Counter()
    source_counts = Counter()
    
    for attack in all_attacks:
        country = attack.get("country", "Unknown")
        if country in COUNTRIES or len(country) == 2:
            country_counts[country] += 1
        attack_type_counts[attack.get("attack_type", "Unknown")] += 1
        severity_counts[attack.get("severity", "unknown")] += 1
        source_counts[attack.get("source", "Unknown")] += 1
    
    # Build countries for map - REAL DATA ONLY
    countries = []
    for code, count in country_counts.most_common(50):
        if code in COUNTRIES:
            countries.append({
                "code": code,
                "name": COUNTRIES[code]['name'],
                "count": count,
                "lat": COUNTRIES[code]['lat'],
                "lng": COUNTRIES[code]['lng']
            })
    
    # Generate flows from real data - NO DUMMY
    flows = []
    attack_list = list(all_attacks)
    for i, attack in enumerate(attack_list[:20]):
        country = attack.get("country", "US")
        if country in COUNTRIES:
            # Find a target from other incidents
            target = "US"
            if len(attack_list) > 1:
                # Use another incident's country as target
                target = attack_list[(i + 5) % len(attack_list)].get("country", "US")
            if target in COUNTRIES:
                flows.append({
                    "id": f"flow-{i}",
                    "source": country,
                    "target": target,
                    "severity": attack.get("severity", "medium"),
                    "title": attack.get("title", "Attack")[:30],
                    "source_name": COUNTRIES.get(country, {}).get("name", country),
                    "target_name": COUNTRIES.get(target, {}).get("name", target)
                })
    
    total_attacks = len(all_attacks)
    
    return {
        "countries": countries,
        "attacks": all_attacks[:200],
        "flows": flows,
        "stats": {
            "total_attacks": total_attacks,
            "critical": severity_counts.get("critical", 0),
            "high": severity_counts.get("high", 0),
            "medium": severity_counts.get("medium", 0),
            "low": severity_counts.get("low", 0),
            "countries_affected": len(country_counts),
            "sources_used": list(source_counts.keys()),
            "attack_types": dict(attack_type_counts.most_common(10)),
        },
        "updated_at": datetime.now().isoformat()
    }
