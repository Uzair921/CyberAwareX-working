"""
ArchitectureService — build as-is security architecture graph from org assets.
"""
from __future__ import annotations

import uuid
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.models.asset import Asset
from app.models.architecture import ArchitectureGraph

DEFAULT_ZONES = [
    {"id": "internet", "name": "Internet", "order": 0, "color": "#EF4444"},
    {"id": "edge", "name": "Edge / Perimeter", "order": 1, "color": "#F97316"},
    {"id": "dmz", "name": "DMZ", "order": 2, "color": "#EAB308"},
    {"id": "internal", "name": "Internal", "order": 3, "color": "#22C55E"},
    {"id": "restricted", "name": "Restricted", "order": 4, "color": "#3B82F6"},
    {"id": "cloud", "name": "Cloud", "order": 5, "color": "#8B5CF6"},
]


def _norm(s: Optional[str]) -> str:
    return (s or "").strip().lower().replace("-", "_").replace(" ", "_")


def _field(asset: Asset, *names: str) -> str:
    for n in names:
        v = getattr(asset, n, None)
        if v is not None and str(v).strip():
            return str(v)
    return ""


def assign_zone(asset: Asset) -> str:
    exposure = _norm(_field(asset, "exposure", "network_exposure"))
    atype = _norm(_field(asset, "asset_type", "type", "category"))
    cat = _norm(_field(asset, "category", "asset_category"))
    name = _norm(_field(asset, "name", "hostname"))
    crit = _norm(_field(asset, "criticality", "priority"))
    blob = f"{atype} {cat} {name}"

    if "cloud" in blob or "aws" in blob or "azure" in blob:
        return "cloud"

    # exposure-driven
    if exposure in ("internet_facing", "internet", "external", "public"):
        if any(x in blob for x in ("firewall", "router", "gateway", "waf", "proxy", "vpn")):
            return "edge"
        if any(x in blob for x in ("web", "mail", "email", "dmz")):
            return "dmz"
        return "dmz"

    if exposure == "dmz":
        return "dmz"

    # type-driven edge
    if any(x in blob for x in ("firewall", "router", "gateway", "waf", "proxy", "vpn_server", "vpn")):
        return "edge"

    if any(x in blob for x in ("switch",)):
        return "edge" if "core" in blob else "internal"

    # restricted: DB, DC, backup, vault
    if any(
        x in blob
        for x in (
            "database",
            "db_server",
            "domain_controller",
            "domain",
            "backup",
            "vault",
            "hsm",
            "file_server",
            "dns_server",
        )
    ):
        if crit in ("critical", "high") or "database" in blob or "backup" in blob:
            return "restricted"

    if crit == "critical" and exposure in ("internal", "", "private"):
        if any(x in blob for x in ("server", "database", "domain")):
            return "restricted"

    return "internal"


def asset_node(asset: Asset, zone_id: str, index: int) -> Dict[str, Any]:
    label = (
        _field(asset, "name")
        or _field(asset, "hostname")
        or _field(asset, "ip_address", "ip")
        or asset.id[:8]
    )
    zone_order = next(z["order"] for z in DEFAULT_ZONES if z["id"] == zone_id)
    return {
        "id": f"asset-{asset.id}",
        "asset_id": asset.id,
        "type": "asset",
        "zone": zone_id,
        "label": label,
        "asset_type": _field(asset, "asset_type", "type", "category") or None,
        "category": _field(asset, "category") or None,
        "exposure": _field(asset, "exposure", "network_exposure") or None,
        "criticality": _field(asset, "criticality") or None,
        "os_name": _field(asset, "os_name", "os") or None,
        "ip_address": _field(asset, "ip_address", "ip") or None,
        "hostname": _field(asset, "hostname") or None,
        "status": _field(asset, "status") or None,
        "position": {
            "x": 80 + zone_order * 220,
            "y": 60 + (index % 40) * 72,
        },
    }


def zone_edges(nodes: List[Dict]) -> List[Dict]:
    present = []
    for z in DEFAULT_ZONES:
        if any(n.get("zone") == z["id"] for n in nodes):
            present.append(z["id"])
    edges = []
    for i in range(len(present) - 1):
        edges.append(
            {
                "id": f"zone-{present[i]}-{present[i+1]}",
                "source": f"zone-{present[i]}",
                "target": f"zone-{present[i+1]}",
                "type": "zone_link",
            }
        )
    return edges


def _org_assets(db: Session, organization_id: str) -> List[Asset]:
    """Load all assets for org; tolerate org_id column variants."""
    q = db.query(Asset)
    cols = {c.name for c in Asset.__table__.columns}
    if "organization_id" in cols:
        assets = q.filter(Asset.organization_id == organization_id).all()
    elif "org_id" in cols:
        assets = q.filter(getattr(Asset, "org_id") == organization_id).all()
    else:
        assets = q.all()

    # optional: skip retired/lost if status column exists
    if "status" in cols:
        filtered = []
        for a in assets:
            st = _norm(getattr(a, "status", None))
            if st in ("retired", "lost", "disposed"):
                continue
            filtered.append(a)
        assets = filtered
    return assets


class ArchitectureService:
    @staticmethod
    def build_as_is_from_assets(
        db: Session,
        organization_id: str,
        created_by: Optional[str] = None,
        save: bool = True,
    ) -> Dict[str, Any]:
        assets = _org_assets(db, organization_id)

        zone_counters: Dict[str, int] = {z["id"]: 0 for z in DEFAULT_ZONES}
        nodes: List[Dict] = []

        for z in DEFAULT_ZONES:
            nodes.append(
                {
                    "id": f"zone-{z['id']}",
                    "type": "zone",
                    "zone": z["id"],
                    "label": z["name"],
                    "color": z["color"],
                    "position": {"x": 40 + z["order"] * 220, "y": 10},
                }
            )

        for a in assets:
            zid = assign_zone(a)
            if zid not in zone_counters:
                zid = "internal"
            idx = zone_counters[zid]
            zone_counters[zid] = idx + 1
            nodes.append(asset_node(a, zid, idx))

        asset_nodes = [n for n in nodes if n["type"] == "asset"]
        edges = zone_edges(asset_nodes)

        meta = {
            "asset_count": len(assets),
            "by_zone": {zid: zone_counters[zid] for zid in zone_counters},
            "generator": "rules_v2",
            "source": "asset_inventory",
        }

        graph_payload = {
            "organization_id": organization_id,
            "kind": "as_is",
            "name": "Current Architecture (auto)",
            "zones": DEFAULT_ZONES,
            "nodes": nodes,
            "edges": edges,
            "meta": meta,
        }

        if not save:
            return graph_payload

        existing = (
            db.query(ArchitectureGraph)
            .filter(
                ArchitectureGraph.organization_id == organization_id,
                ArchitectureGraph.kind == "as_is",
            )
            .order_by(ArchitectureGraph.version.desc())
            .first()
        )
        version = (existing.version + 1) if existing else 1

        row = ArchitectureGraph(
            id=str(uuid.uuid4()),
            organization_id=organization_id,
            kind="as_is",
            name="Current Architecture (auto)",
            version=version,
            zones_json=DEFAULT_ZONES,
            nodes_json=nodes,
            edges_json=edges,
            meta_json=meta,
            created_by=created_by,
        )
        db.add(row)
        db.commit()
        db.refresh(row)

        graph_payload["id"] = row.id
        graph_payload["version"] = row.version
        return graph_payload

    @staticmethod
    def get_latest_as_is(db: Session, organization_id: str) -> Optional[ArchitectureGraph]:
        return (
            db.query(ArchitectureGraph)
            .filter(
                ArchitectureGraph.organization_id == organization_id,
                ArchitectureGraph.kind == "as_is",
            )
            .order_by(ArchitectureGraph.version.desc())
            .first()
        )
