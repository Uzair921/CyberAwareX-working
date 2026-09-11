from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.database import get_db
from app.models.threat_actor import ThreatActor
from app.core.security import get_current_active_user

router = APIRouter(prefix="/api/v1/apt", tags=["APT & Threat Actors"])

# Sample APT data
SAMPLE_APT_GROUPS = [
    {
        "id": "apt-1",
        "name": "APT28 (Fancy Bear)",
        "origin": "Russia",
        "status": "Active",
        "icon": "🇷🇺",
        "description": "Russian state-sponsored group targeting governments, military, and energy sectors.",
        "techniques": ["Phishing", "Spear-phishing", "Credential Dumping", "Lateral Movement"],
        "target_industries": ["Government", "Military", "Energy", "Media"],
        "mitre_id": "intrusion-set--apt28"
    },
    {
        "id": "apt-2",
        "name": "APT29 (Cozy Bear)",
        "origin": "Russia",
        "status": "Active",
        "icon": "🇷🇺",
        "description": "Russian intelligence agency FSB linked group targeting governments and think tanks.",
        "techniques": ["Supply Chain Attack", "Watering Hole", "Zero-day Exploit"],
        "target_industries": ["Government", "Defense", "Technology", "Think Tanks"],
        "mitre_id": "intrusion-set--apt29"
    },
    {
        "id": "apt-3",
        "name": "Lazarus Group",
        "origin": "North Korea",
        "status": "Active",
        "icon": "🇰🇵",
        "description": "North Korean state-sponsored group conducting cyber espionage and cybercrime.",
        "techniques": ["Ransomware", "Crypto Theft", "Phishing", "Social Engineering"],
        "target_industries": ["Cryptocurrency", "Finance", "Media", "Aerospace"],
        "mitre_id": "intrusion-set--lazarus"
    },
    {
        "id": "apt-4",
        "name": "APT41 (Winnti Group)",
        "origin": "China",
        "status": "Active",
        "icon": "🇨🇳",
        "description": "Chinese threat group linked to espionage and financially motivated attacks.",
        "techniques": ["Backdoor", "Keylogging", "Persistence", "Exfiltration"],
        "target_industries": ["Healthcare", "Technology", "Entertainment", "Gaming"],
        "mitre_id": "intrusion-set--apt41"
    },
    {
        "id": "apt-5",
        "name": "LockBit Group",
        "origin": "Unknown",
        "status": "Active",
        "icon": "💀",
        "description": "Ransomware-as-a-service group known for fast encryption and double extortion.",
        "techniques": ["Ransomware", "Double Extortion", "RaaS"],
        "target_industries": ["All Sectors", "Healthcare", "Education", "Manufacturing"],
        "mitre_id": "intrusion-set--lockbit"
    }
]

@router.get("/groups")
@router.get("/groups/")
def get_apt_groups(
    limit: int = 20,
    offset: int = 0,
    db: Session = Depends(get_db)
):
    """Get all APT groups"""
    db_groups = db.query(ThreatActor).limit(limit).offset(offset).all()
    
    if db_groups:
        return {
            "groups": [
                {
                    "id": g.id,
                    "name": g.name,
                    "origin": g.origin,
                    "status": g.status,
                    "icon": g.icon or "🎯",
                    "description": g.description,
                    "techniques": g.techniques or [],
                    "target_industries": g.target_sectors or [],
                    "mitre_id": g.mitre_id
                } for g in db_groups
            ],
            "total": db.query(ThreatActor).count()
        }
    
    return {"groups": SAMPLE_APT_GROUPS, "total": len(SAMPLE_APT_GROUPS)}

@router.get("/groups/{group_id}")
def get_apt_group_detail(
    group_id: str,
    db: Session = Depends(get_db)
):
    """Get APT group details"""
    db_group = db.query(ThreatActor).filter(ThreatActor.id == group_id).first()
    if db_group:
        return {
            "id": db_group.id,
            "name": db_group.name,
            "origin": db_group.origin,
            "status": db_group.status,
            "icon": db_group.icon or "🎯",
            "description": db_group.description,
            "description_clean": getattr(db_group, "description_clean", None),
            "techniques": db_group.techniques or [],
            "target_industries": db_group.target_sectors or [],
            "mitre_id": db_group.mitre_id,
            "mitre_group_id": getattr(db_group, "mitre_group_id", None),
            "aliases": db_group.aliases or [],
            "software": db_group.associated_malware or [],
            "references": getattr(db_group, "references_json", None) or [],
        }
    
    for apt in SAMPLE_APT_GROUPS:
        if apt["id"] == group_id:
            return apt
    
    raise HTTPException(status_code=404, detail="APT group not found")

@router.post("/sync")
@router.post("/sync/")
def sync_apt_data(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user)
):
    """Sync APT data from MITRE ATT&CK"""
    if current_user.role != 'super_admin':
        raise HTTPException(status_code=403, detail="Super admin access required")
    
    count = 0
    for apt in SAMPLE_APT_GROUPS:
        existing = db.query(ThreatActor).filter(ThreatActor.id == apt["id"]).first()
        if not existing:
            new_actor = ThreatActor(
                id=apt["id"],
                name=apt["name"],
                origin=apt.get("origin", "Unknown"),
                status=apt.get("status", "Active"),
                icon=apt.get("icon", "🎯"),
                description=apt.get("description", ""),
                techniques=apt.get("techniques", []),
                target_sectors=apt.get("target_industries", []),
                mitre_id=apt.get("mitre_id", "")
            )
            db.add(new_actor)
            count += 1
    
    db.commit()
    return {"groups_synced": count, "message": f"Synced {count} APT groups"}


@router.post("/sync-mitre")
@router.post("/sync-mitre/")
def sync_mitre_attack(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Re-enrich all threat_actors from cached MITRE ATT&CK STIX."""
    if getattr(current_user, "role", None) not in ("super_admin", "org_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    from app.services.mitre_apt_enricher import (
        build_mitre_index,
        enrich_group_by_name,
        clean_description,
    )
    from app.models.threat_actor import ThreatActor

    index = build_mitre_index()
    updated = 0
    for a in db.query(ThreatActor).all():
        data = enrich_group_by_name(a.name, index)
        if not data:
            continue
        a.aliases = data.get("aliases") or a.aliases or []
        a.techniques = data.get("techniques") or []
        a.associated_malware = data.get("software") or []
        a.mitre_id = data.get("mitre_id") or a.mitre_id
        a.technique_count = len(a.techniques or [])
        a.malware_count = len(a.associated_malware or [])
        if hasattr(a, "mitre_group_id"):
            a.mitre_group_id = data.get("mitre_group_id")
        if hasattr(a, "references_json"):
            a.references_json = data.get("references") or []
        if hasattr(a, "description_clean"):
            a.description_clean = clean_description(
                data.get("description") or a.description or ""
            )
        if data.get("description") and len(data["description"]) > len(a.description or ""):
            a.description = data["description"]
        updated += 1
    db.commit()
    return {"updated": updated, "message": f"MITRE ATT&CK enrich complete ({updated} actors)"}

