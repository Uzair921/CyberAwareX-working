"""
Enrich threat_actors from MITRE ATT&CK enterprise-attack STIX bundle.
Downloads once (or uses cache), maps group name → techniques + software.
"""
from __future__ import annotations

import json
import re
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

STIX_URL = (
    "https://raw.githubusercontent.com/mitre/cti/master/"
    "enterprise-attack/enterprise-attack.json"
)
CACHE_PATH = Path("/tmp/enterprise-attack.json")


def _load_stix() -> Dict[str, Any]:
    if CACHE_PATH.exists() and CACHE_PATH.stat().st_size > 1_000_000:
        with open(CACHE_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    req = urllib.request.Request(STIX_URL, headers={"User-Agent": "Defend Core One/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.load(resp)
    CACHE_PATH.write_text(json.dumps(data), encoding="utf-8")
    return data


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def build_mitre_index() -> Dict[str, Any]:
    """
    Returns:
      by_name: normalized name/alias → group info
      attack_patterns: id → {external_id, name}
      malware/tools: id → {external_id, name}
      relationships: list
    """
    bundle = _load_stix()
    objects = bundle.get("objects") or []

    attack_patterns: Dict[str, Dict] = {}
    malware: Dict[str, Dict] = {}
    tools: Dict[str, Dict] = {}
    groups: List[Dict] = []
    relationships: List[Dict] = []

    for o in objects:
        t = o.get("type")
        if t == "attack-pattern":
            ext = next(
                (x for x in (o.get("external_references") or []) if x.get("source_name") == "mitre-attack"),
                {},
            )
            attack_patterns[o["id"]] = {
                "stix_id": o["id"],
                "external_id": ext.get("external_id"),
                "name": o.get("name"),
                "url": ext.get("url"),
            }
        elif t == "malware":
            ext = next(
                (x for x in (o.get("external_references") or []) if x.get("source_name") == "mitre-attack"),
                {},
            )
            malware[o["id"]] = {
                "stix_id": o["id"],
                "external_id": ext.get("external_id"),
                "name": o.get("name"),
                "url": ext.get("url"),
            }
        elif t == "tool":
            ext = next(
                (x for x in (o.get("external_references") or []) if x.get("source_name") == "mitre-attack"),
                {},
            )
            tools[o["id"]] = {
                "stix_id": o["id"],
                "external_id": ext.get("external_id"),
                "name": o.get("name"),
                "url": ext.get("url"),
            }
        elif t == "intrusion-set":
            groups.append(o)
        elif t == "relationship":
            relationships.append(o)

    by_name: Dict[str, Dict] = {}
    for g in groups:
        if g.get("revoked"):
            continue
        ext = next(
            (x for x in (g.get("external_references") or []) if x.get("source_name") == "mitre-attack"),
            {},
        )
        aliases = list(g.get("aliases") or [])
        names = [g.get("name")] + aliases
        info = {
            "stix_id": g["id"],
            "name": g.get("name"),
            "aliases": aliases,
            "description": g.get("description") or "",
            "mitre_group_id": ext.get("external_id"),  # G0060
            "mitre_url": ext.get("url"),
            "mitre_id": g["id"],  # intrusion-set--...
            "references": [
                {
                    "source_name": r.get("source_name"),
                    "url": r.get("url"),
                    "description": r.get("description"),
                    "external_id": r.get("external_id"),
                }
                for r in (g.get("external_references") or [])
                if r.get("url")
            ],
        }
        for n in names:
            if n:
                by_name[_norm(n)] = info

    # relationships: intrusion-set uses attack-pattern / malware / tool
    uses_map: Dict[str, Dict[str, List]] = {}
    for rel in relationships:
        if rel.get("relationship_type") != "uses":
            continue
        src = rel.get("source_ref")
        tgt = rel.get("target_ref")
        if not src or not tgt:
            continue
        if not src.startswith("intrusion-set--"):
            continue
        bucket = uses_map.setdefault(src, {"techniques": [], "software": []})
        if tgt in attack_patterns:
            bucket["techniques"].append(attack_patterns[tgt])
        elif tgt in malware:
            bucket["software"].append({**malware[tgt], "type": "malware"})
        elif tgt in tools:
            bucket["software"].append({**tools[tgt], "type": "tool"})

    return {"by_name": by_name, "uses_map": uses_map}


def enrich_group_by_name(name: str, index: Optional[Dict] = None) -> Optional[Dict[str, Any]]:
    index = index or build_mitre_index()
    info = index["by_name"].get(_norm(name))
    if not info:
        # fuzzy: substring match
        n = _norm(name)
        for k, v in index["by_name"].items():
            if n in k or k in n:
                info = v
                break
    if not info:
        return None

    uses = index["uses_map"].get(info["stix_id"], {"techniques": [], "software": []})
    # dedupe techniques by external_id
    tech_seen = set()
    techniques = []
    for t in uses["techniques"]:
        eid = t.get("external_id") or t.get("name")
        if eid in tech_seen:
            continue
        tech_seen.add(eid)
        techniques.append(
            {
                "id": t.get("external_id"),
                "name": t.get("name"),
                "url": t.get("url"),
                "stix_id": t.get("stix_id"),
            }
        )
    techniques.sort(key=lambda x: x.get("id") or "")

    soft_seen = set()
    software = []
    for s in uses["software"]:
        key = s.get("external_id") or s.get("name")
        if key in soft_seen:
            continue
        soft_seen.add(key)
        software.append(
            {
                "id": s.get("external_id"),
                "name": s.get("name"),
                "url": s.get("url"),
                "type": s.get("type"),
            }
        )
    software.sort(key=lambda x: x.get("name") or "")

    return {
        **info,
        "techniques": techniques,
        "software": software,
    }


def clean_description(raw: str) -> str:
    if not raw:
        return ""
    s = re.sub(r"\(Citation:[^)]*\)", "", raw)
    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s
