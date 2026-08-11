"""
Org-aware threat correlation:
  Asset OS + AssetSoftware  ↔  cve_products
  Organization.sector       ↔  feeds/incidents (keyword/sector)
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.models.organization import Organization
from app.models.asset import Asset
from app.models.asset_software import AssetSoftware
from app.models.cve_product import CveProduct
from app.services.cve_matcher import names_match, version_in_range, normalize_cve_id


class OrgThreatAnalysisService:

    @staticmethod
    def match_cves_for_asset(db: Session, asset_id: str) -> List[Dict[str, Any]]:
        asset = db.query(Asset).filter(Asset.id == asset_id).first()
        if not asset:
            return []

        software = db.query(AssetSoftware).filter(AssetSoftware.asset_id == asset_id).all()
        results: List[Dict[str, Any]] = []
        seen = set()

        # 1) OS matches (CPE part often 'o')
        if asset.os_name:
            q = db.query(CveProduct).filter(CveProduct.product.isnot(None))
            for row in q.limit(5000).all():
                if not names_match(asset.os_name, row.product) and not names_match(
                    asset.os_name, row.vendor
                ):
                    # also try product contains ubuntu/windows etc.
                    if not names_match(asset.os_name, f"{row.vendor}_{row.product}"):
                        continue
                if not version_in_range(
                    asset.os_version, row.version_exact, row.version_start, row.version_end
                ):
                    continue
                key = (row.cve_id, row.product)
                if key in seen:
                    continue
                seen.add(key)
                results.append({
                    "cve_id": row.cve_id,
                    "severity": row.severity,
                    "cvss_score": row.cvss_score,
                    "matched_on": "os",
                    "asset_id": asset.id,
                    "asset_name": asset.name,
                    "product": row.product,
                    "vendor": row.vendor,
                    "installed": f"{asset.os_name} {asset.os_version or ''}".strip(),
                    "title": row.title,
                })

        # 2) Installed software matches
        for sw in software:
            q = db.query(CveProduct).filter(CveProduct.product.isnot(None))
            for row in q.limit(5000).all():
                prod_ok = names_match(sw.name, row.product) or names_match(
                    sw.name, f"{row.vendor} {row.product}"
                )
                vend_ok = not sw.vendor or names_match(sw.vendor, row.vendor)
                if not prod_ok:
                    continue
                if sw.vendor and not vend_ok and not names_match(sw.name, row.product):
                    continue
                if not version_in_range(
                    sw.version, row.version_exact, row.version_start, row.version_end
                ):
                    continue
                key = (row.cve_id, sw.id)
                if key in seen:
                    continue
                seen.add(key)
                results.append({
                    "cve_id": row.cve_id,
                    "severity": row.severity,
                    "cvss_score": row.cvss_score,
                    "matched_on": "software",
                    "asset_id": asset.id,
                    "asset_name": asset.name,
                    "software_id": sw.id,
                    "software_name": sw.name,
                    "software_version": sw.version,
                    "product": row.product,
                    "vendor": row.vendor,
                    "title": row.title,
                })

        # Sort: critical first
        order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
        results.sort(key=lambda x: (order.get((x.get("severity") or "").lower(), 9), -(x.get("cvss_score") or 0)))
        return results

    @staticmethod
    def match_cves_for_org(db: Session, org_id: str) -> Dict[str, Any]:
        assets = db.query(Asset).filter(Asset.organization_id == org_id).all()
        all_matches: List[Dict[str, Any]] = []
        for a in assets:
            all_matches.extend(OrgThreatAnalysisService.match_cves_for_asset(db, a.id))

        by_sev = {"critical": 0, "high": 0, "medium": 0, "low": 0}
        for m in all_matches:
            s = (m.get("severity") or "medium").lower()
            if s in by_sev:
                by_sev[s] += 1

        return {
            "organization_id": org_id,
            "asset_count": len(assets),
            "vulnerability_count": len(all_matches),
            "by_severity": by_sev,
            "matches": all_matches,
        }

    @staticmethod
    def sector_relevant_feed_filter(org: Organization, feeds: list) -> list:
        """Lightweight sector keyword filter on global feeds."""
        sector = (getattr(org, "sector", None) or getattr(org, "sector_category", None) or "").lower()
        if not sector:
            return feeds
        keywords = {
            "financial": ["bank", "finance", "fintech", "payment", "swift"],
            "healthcare": ["hospital", "health", "medical", "patient", "pharma"],
            "government": ["government", "federal", "ministry", "public sector"],
            "energy": ["energy", "power", "oil", "gas", "utility", "grid"],
            "technology": ["software", "saas", "cloud", "tech", "it services"],
        }
        keys = keywords.get(sector, [sector])
        out = []
        for f in feeds:
            text = f"{getattr(f, 'title', '')} {getattr(f, 'summary', '')}".lower()
            if any(k in text for k in keys):
                out.append(f)
        return out or feeds  # fallback: all if nothing matched
