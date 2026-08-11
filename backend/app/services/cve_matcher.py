"""
CVE ↔ Asset / AssetSoftware correlation helpers.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple


def normalize_cve_id(raw: Optional[str]) -> Optional[str]:
    """Ensure single CVE- prefix. Fixes CVE-CVE-2024-xxx bug."""
    if not raw:
        return None
    s = str(raw).strip().upper()
    s = re.sub(r"^(CVE-)+", "CVE-", s)
    if not s.startswith("CVE-"):
        s = f"CVE-{s}"
    return s


def parse_cpe23(uri: str) -> Dict[str, Optional[str]]:
    """
    CPE 2.3: cpe:2.3:a:vendor:product:version:update:edition:lang:...
    """
    parts = (uri or "").split(":")
    # cpe:2.3:part:vendor:product:version:...
    if len(parts) < 6:
        return {"vendor": None, "product": None, "version": None, "part": None}
    return {
        "part": parts[2] if parts[2] != "*" else None,  # a=app, o=os, h=hardware
        "vendor": parts[3] if parts[3] not in ("*", "-") else None,
        "product": parts[4] if parts[4] not in ("*", "-") else None,
        "version": parts[5] if parts[5] not in ("*", "-") else None,
    }


def severity_from_cvss(score: Optional[float], nvd_severity: Optional[str] = None) -> str:
    if nvd_severity:
        s = nvd_severity.lower()
        if s in ("critical", "high", "medium", "low"):
            return s
    if score is None:
        return "medium"
    if score >= 9.0:
        return "critical"
    if score >= 7.0:
        return "high"
    if score >= 4.0:
        return "medium"
    return "low"


def _norm(s: Optional[str]) -> str:
    if not s:
        return ""
    return re.sub(r"[^a-z0-9]", "", s.lower())


def names_match(a: Optional[str], b: Optional[str]) -> bool:
    """Loose product/vendor match (http_server vs Apache HTTP Server)."""
    na, nb = _norm(a), _norm(b)
    if not na or not nb:
        return False
    return na == nb or na in nb or nb in na


def version_in_range(
    installed: Optional[str],
    exact: Optional[str] = None,
    start: Optional[str] = None,
    end: Optional[str] = None,
) -> bool:
    """
    Simple version check. If no version constraints on CVE side → treat as match
    (conservative: still surface the CVE; admin can dismiss).
    """
    if not installed:
        return True  # unknown installed version → still show CVE
    if exact and exact not in ("*", "-"):
        return _norm(installed) == _norm(exact) or installed.startswith(exact)
    # If only start/end present without proper semver parser, be permissive
    return True


def extract_cpes_from_nvd_item(cve_item: Dict[str, Any]) -> List[str]:
    """Pull CPE URIs from NVD 2.0 style JSON."""
    uris: List[str] = []
    cve = cve_item.get("cve") or cve_item

    # NVD API 2.0: configurations[].nodes[].cpeMatch[].criteria
    for conf in cve.get("configurations") or []:
        for node in conf.get("nodes") or []:
            for match in node.get("cpeMatch") or []:
                criteria = match.get("criteria") or match.get("cpe23Uri")
                if criteria:
                    uris.append(criteria)
            for child in node.get("children") or []:
                for match in child.get("cpeMatch") or []:
                    criteria = match.get("criteria") or match.get("cpe23Uri")
                    if criteria:
                        uris.append(criteria)

    # Fallback older shapes
    if not uris:
        impacts = cve.get("configurations") or []
        if isinstance(impacts, dict):
            pass

    return list(dict.fromkeys(uris))  # unique, order preserved


def extract_cvss(cve_item: Dict[str, Any]) -> Tuple[Optional[float], Optional[str]]:
    cve = cve_item.get("cve") or cve_item
    metrics = cve.get("metrics") or {}
    for key in ("cvssMetricV31", "cvssMetricV30", "cvssMetricV2"):
        arr = metrics.get(key) or []
        if arr:
            data = arr[0].get("cvssData") or {}
            score = data.get("baseScore")
            sev = data.get("baseSeverity") or arr[0].get("baseSeverity")
            return (float(score) if score is not None else None, sev)
    return None, None
