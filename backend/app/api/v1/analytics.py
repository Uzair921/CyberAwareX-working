from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database.database import get_db
from app.models.threat_intel import ThreatIncident, ThreatFeed
from app.services.analytics_service import AnalyticsService
from typing import List, Dict
import re

router = APIRouter(prefix="/api/v1/analytics", tags=["Analytics"])

@router.get("/geo-data")
def get_geo_data(db: Session = Depends(get_db)):
    """Get geographic attack data for world map"""
    incidents = db.query(ThreatIncident).all()
    
    # Extract countries from indicators or source
    country_data = {}
    for inc in incidents:
        # Try to extract country from description or indicators
        text = (inc.description or "") + " " + (" ".join(inc.indicators or []))
        
        # Simple country extraction (expand this)
        countries = {
            'US': ['US', 'USA', 'United States', 'America'],
            'CN': ['CN', 'China', 'Chinese'],
            'RU': ['RU', 'Russia', 'Russian'],
            'GB': ['GB', 'UK', 'United Kingdom', 'Britain'],
            'DE': ['DE', 'Germany'],
            'FR': ['FR', 'France'],
            'IN': ['IN', 'India'],
            'BR': ['BR', 'Brazil'],
            'JP': ['JP', 'Japan'],
            'KR': ['KR', 'South Korea'],
            'NL': ['NL', 'Netherlands'],
            'SE': ['SE', 'Sweden'],
            'RO': ['RO', 'Romania'],
            'VN': ['VN', 'Vietnam'],
        }
        
        for code, names in countries.items():
            if any(name in text or name in inc.source for name in names):
                country_data[code] = country_data.get(code, 0) + 1
                break
    
    return {
        "countries": [{"code": k, "count": v} for k, v in country_data.items()],
        "total_attacks": len(incidents)
    }

@router.get("/source-stats")
def get_source_stats(db: Session = Depends(get_db)):
    """Get statistics for all sources"""
    incidents = db.query(ThreatIncident).all()
    feeds = db.query(ThreatFeed).all()
    
    source_stats = {}
    for inc in incidents:
        source = inc.source or "Unknown"
        if source not in source_stats:
            source_stats[source] = {
                "total": 0,
                "critical": 0,
                "high": 0,
                "medium": 0,
                "low": 0,
                "iocs": []
            }
        source_stats[source]["total"] += 1
        severity = inc.severity or "low"
        if severity in source_stats[source]:
            source_stats[source][severity] += 1
        if inc.indicators:
            source_stats[source]["iocs"].extend(inc.indicators)
    
    # Add feed sources
    for feed in feeds:
        source = feed.source or "Unknown"
        if source not in source_stats:
            source_stats[source] = {
                "total": 0,
                "critical": 0,
                "high": 0,
                "medium": 0,
                "low": 0,
                "iocs": [],
                "feeds": 0
            }
        source_stats[source]["feeds"] = source_stats[source].get("feeds", 0) + 1
    
    return source_stats

@router.get("/top-iocs")
def get_top_iocs(limit: int = 20, db: Session = Depends(get_db)):
    """Get most common IOCs"""
    incidents = db.query(ThreatIncident).all()
    
    ioc_types = {
        "ips": {},
        "domains": {},
        "urls": {},
        "hashes": {},
        "emails": {},
        "cves": {}
    }
    
    ip_pattern = r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b'
    domain_pattern = r'\b(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b'
    url_pattern = r'https?://[^\s<>"\'{}|\\^`\[\]]+'
    hash_pattern = r'\b[a-fA-F0-9]{32,64}\b'
    email_pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
    cve_pattern = r'CVE-\d{4}-\d{4,7}'
    
    for inc in incidents:
        text = (inc.description or "") + " " + (" ".join(inc.indicators or []))
        
        for ip in re.findall(ip_pattern, text):
            if not ip.startswith(('0.', '127.', '255.', '192.168.', '10.', '172.')):
                ioc_types["ips"][ip] = ioc_types["ips"].get(ip, 0) + 1
        
        for domain in re.findall(domain_pattern, text):
            if '.' in domain and len(domain) > 5:
                ioc_types["domains"][domain] = ioc_types["domains"].get(domain, 0) + 1
        
        for url in re.findall(url_pattern, text):
            ioc_types["urls"][url] = ioc_types["urls"].get(url, 0) + 1
        
        for hash_val in re.findall(hash_pattern, text):
            ioc_types["hashes"][hash_val] = ioc_types["hashes"].get(hash_val, 0) + 1
        
        for email in re.findall(email_pattern, text):
            ioc_types["emails"][email] = ioc_types["emails"].get(email, 0) + 1
        
        for cve in re.findall(cve_pattern, text, re.IGNORECASE):
            ioc_types["cves"][cve] = ioc_types["cves"].get(cve, 0) + 1
    
    result = {}
    for ioc_type, items in ioc_types.items():
        sorted_items = sorted(items.items(), key=lambda x: x[1], reverse=True)[:limit]
        result[ioc_type] = [{"value": k, "count": v} for k, v in sorted_items]
    
    return result
