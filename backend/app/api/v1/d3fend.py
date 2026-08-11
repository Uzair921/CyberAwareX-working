from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional

from app.database.database import get_db
from app.models.threat_actor import ThreatActor
from app.services.d3fend_service import D3FendService
from app.utils.security import get_current_active_user

router = APIRouter(prefix="/api/v1/d3fend", tags=["D3FEND"])


@router.get("/by-attack/{tech_id}")
def defenses_for_attack_technique(
    tech_id: str,
    current_user=Depends(get_current_active_user),
):
    """Map one ATT&CK technique ID → D3FEND countermeasures."""
    result = D3FendService.get_defenses_for_technique(tech_id)
    return result


@router.get("/for-apt/{group_id}")
def defenses_for_apt(
    group_id: str,
    limit_techniques: int = Query(30, ge=1, le=80),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """
    Aggregate D3FEND defenses for all ATT&CK techniques
    linked to this threat actor.
    """
    actor = db.query(ThreatActor).filter(ThreatActor.id == group_id).first()
    if not actor:
        raise HTTPException(status_code=404, detail="APT group not found")

    tech_ids = D3FendService.extract_tech_ids_from_actor(actor.techniques or [])
    agg = D3FendService.get_defenses_for_techniques(
        tech_ids, max_techniques=limit_techniques
    )
    return {
        "apt_id": actor.id,
        "apt_name": actor.name,
        "mitre_group_id": getattr(actor, "mitre_group_id", None),
        "attack_technique_count": len(tech_ids),
        **agg,
    }
