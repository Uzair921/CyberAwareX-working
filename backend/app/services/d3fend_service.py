"""
D3FendService — map ATT&CK technique IDs → D3FEND countermeasures.

Primary source: official alpha API
  GET https://d3fend.mitre.org/api/offensive-technique/attack/{TECH}.json

Cache: in-process + optional DB table later.
"""
from __future__ import annotations

import re
import time
from typing import Any, Dict, List, Optional, Set
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
import json

BASE = "https://d3fend.mitre.org/api/offensive-technique/attack"
UA = "Defend Core One/1.0 (security-awareness; +https://localhost)"

# tech_id -> {fetched_at, defenses: [...]}
_CACHE: Dict[str, Dict[str, Any]] = {}
_CACHE_TTL = 7 * 24 * 3600  # 7 days


def _norm_tech_id(tech_id: str) -> str:
    """T1003.001 or t1003.001 → T1003.001"""
    s = (tech_id or "").strip().upper()
    s = re.sub(r"^ATTACK:", "", s)
    if not s.startswith("T"):
        s = "T" + s
    return s


def _parent_id(tech_id: str) -> Optional[str]:
    """T1003.001 → T1003"""
    if "." in tech_id:
        return tech_id.split(".")[0]
    return None


def _fetch_raw(tech_id: str, timeout: int = 25) -> Optional[dict]:
    url = f"{BASE}/{tech_id}.json"
    req = Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    try:
        with urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except HTTPError as e:
        if e.code == 404:
            return None
        raise
    except (URLError, TimeoutError, json.JSONDecodeError):
        return None


def _parse_bindings(data: dict) -> List[Dict[str, str]]:
    """Dedupe by def_tech_id from SPARQL-style response."""
    results = (data or {}).get("off_to_def", {}).get("results", {}).get("bindings") or []
    seen: Set[str] = set()
    out: List[Dict[str, str]] = []
    for b in results:
        def_id = (b.get("def_tech_id") or {}).get("value")
        if not def_id or def_id in seen:
            continue
        seen.add(def_id)
        label = (b.get("def_tech_label") or {}).get("value") or def_id
        tactic = (b.get("def_tactic_label") or {}).get("value") or ""
        parent = (b.get("def_tech_parent_label") or {}).get("value") or ""
        artifact = (b.get("def_artifact_label") or {}).get("value") or ""
        # public technique page pattern
        slug = label.replace(" ", "")
        url = f"https://d3fend.mitre.org/technique/d3f:{slug}"
        out.append(
            {
                "id": def_id,
                "name": label,
                "tactic": tactic,
                "parent": parent,
                "artifact": artifact,
                "url": url,
            }
        )
    # sort: tactic then id
    tactic_order = {
        "Model": 0,
        "Harden": 1,
        "Detect": 2,
        "Isolate": 3,
        "Deceive": 4,
        "Evict": 5,
        "Restore": 6,
    }
    out.sort(key=lambda x: (tactic_order.get(x["tactic"], 99), x["id"]))
    return out


class D3FendService:
    @staticmethod
    def get_defenses_for_technique(
        tech_id: str,
        use_cache: bool = True,
        fallback_parent: bool = True,
    ) -> Dict[str, Any]:
        tid = _norm_tech_id(tech_id)
        now = time.time()

        if use_cache and tid in _CACHE:
            entry = _CACHE[tid]
            if now - entry["fetched_at"] < _CACHE_TTL:
                return {
                    "attack_id": tid,
                    "defenses": entry["defenses"],
                    "source": "cache",
                    "count": len(entry["defenses"]),
                }

        raw = _fetch_raw(tid)
        defenses = _parse_bindings(raw) if raw else []

        # parent fallback e.g. T1003.001 → T1003
        if not defenses and fallback_parent:
            parent = _parent_id(tid)
            if parent:
                raw_p = _fetch_raw(parent)
                defenses = _parse_bindings(raw_p) if raw_p else []
                if defenses:
                    tid_used = parent
                else:
                    tid_used = tid
            else:
                tid_used = tid
        else:
            tid_used = tid

        _CACHE[tid] = {"fetched_at": now, "defenses": defenses}
        return {
            "attack_id": tid,
            "resolved_id": tid_used,
            "defenses": defenses,
            "source": "live",
            "count": len(defenses),
        }

    @staticmethod
    def get_defenses_for_techniques(
        tech_ids: List[str],
        max_techniques: int = 40,
    ) -> Dict[str, Any]:
        """Union of defenses across many ATT&CK IDs (APT profile)."""
        by_id: Dict[str, Dict[str, str]] = {}
        per_tech: Dict[str, int] = {}
        queried = 0

        for raw_id in tech_ids:
            if queried >= max_techniques:
                break
            tid = _norm_tech_id(raw_id if isinstance(raw_id, str) else str(raw_id.get("id") or ""))
            if not tid or not tid.startswith("T"):
                continue
            queried += 1
            res = D3FendService.get_defenses_for_technique(tid)
            per_tech[tid] = res["count"]
            for d in res["defenses"]:
                by_id[d["id"]] = d

        defenses = list(by_id.values())
        tactic_order = {
            "Model": 0,
            "Harden": 1,
            "Detect": 2,
            "Isolate": 3,
            "Deceive": 4,
            "Evict": 5,
            "Restore": 6,
        }
        defenses.sort(key=lambda x: (tactic_order.get(x["tactic"], 99), x["id"]))

        by_tactic: Dict[str, List] = {}
        for d in defenses:
            by_tactic.setdefault(d["tactic"] or "Other", []).append(d)

        return {
            "techniques_queried": queried,
            "per_technique_counts": per_tech,
            "defenses": defenses,
            "by_tactic": by_tactic,
            "count": len(defenses),
        }

    @staticmethod
    def extract_tech_ids_from_actor(techniques: Any) -> List[str]:
        ids: List[str] = []
        if not techniques:
            return ids
        for t in techniques:
            if isinstance(t, str):
                if re.match(r"T\d{4}", t, re.I):
                    ids.append(t)
            elif isinstance(t, dict):
                tid = t.get("id") or t.get("external_id") or ""
                if tid:
                    ids.append(str(tid))
        # unique preserve order
        seen = set()
        out = []
        for i in ids:
            n = _norm_tech_id(i)
            if n not in seen:
                seen.add(n)
                out.append(n)
        return out
