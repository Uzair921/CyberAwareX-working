from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.database import get_db
from app.models.apt import APTGroup
from app.models.user import User
from app.utils.security import get_current_active_user
from app.core.roles import SUPER_ADMIN, ORG_ADMIN

router = APIRouter(prefix="/api/v1/apt", tags=["APT Groups"])

@router.get("/groups")
def get_apt_groups(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all APT groups from MITRE ATT&CK"""
    query = db.query(APTGroup)
    
    if search:
        query = query.filter(
            APTGroup.name.ilike(f"%{search}%") |
            APTGroup.aliases.contains([search])
        )
    
    total = query.count()
    groups = query.offset(offset).limit(limit).all()
    
    return {
        "groups": [
            {
                "id": g.id,
                "name": g.name,
                "aliases": g.aliases or [],
                "description": g.description or "",
                "origin": g.origin or "Unknown",
                "status": g.status or "Active",
                "techniques": g.techniques or [],
                "software": g.software or [],
                "target_industries": g.target_industries or [],
                "motivation": g.motivation or [],
                "active_since": g.active_since,
                "mitre_id": g.mitre_id,
                "incident_count": g.incident_count or 0
            } for g in groups
        ],
        "total": total,
        "limit": limit,
        "offset": offset
    }

@router.get("/groups/{group_id}")
def get_apt_group(
    group_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get a specific APT group"""
    group = db.query(APTGroup).filter(APTGroup.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="APT group not found")
    
    return {
        "id": group.id,
        "name": group.name,
        "aliases": group.aliases or [],
        "description": group.description or "",
        "origin": group.origin or "Unknown",
        "status": group.status or "Active",
        "techniques": group.techniques or [],
        "software": group.software or [],
        "target_industries": group.target_industries or [],
        "motivation": group.motivation or [],
        "active_since": group.active_since,
        "mitre_id": group.mitre_id,
        "incident_count": group.incident_count or 0,
        "created_at": group.created_at,
        "updated_at": group.updated_at
    }

@router.post("/sync")
def sync_apt_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Manually sync APT data from MITRE ATT&CK"""
    if current_user.role != SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin access required")
    
    from app.services.apt_sync import APTSyncService
    count = APTSyncService.sync_from_mitre()
    return {"message": f"Synced {count} APT groups from MITRE", "count": count}

@router.post("/sync")
def sync_apt_groups(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Manually sync APT groups from MITRE ATT&CK"""
    from app.services.mitre_service import MITREService
    
    try:
        count = MITREService.sync_to_database()
        return {
            "success": True,
            "message": f"Synced {count} APT groups from MITRE ATT&CK",
            "groups_synced": count,
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Sync failed: {str(e)}")
