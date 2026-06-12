from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.models.organization import Organization
from app.models.branch import Branch
from app.models.department import Department
from app.models.user import User

class SearchService:
    @staticmethod
    def global_search(db: Session, query: str, filters: dict = None):
        if filters is None:
            filters = {}
            
        results = {
            "organizations": [],
            "branches": [],
            "departments": [],
            "users": []
        }
        
        search_term = f"%{query}%"
        
        if not filters.get("type") or filters["type"] == "organization":
            results["organizations"] = db.query(Organization).filter(
                or_(
                    Organization.name.ilike(search_term),
                    Organization.primary_email.ilike(search_term),
                    Organization.primary_phone.ilike(search_term)
                )
            ).limit(10).all()
        
        if not filters.get("type") or filters["type"] == "branch":
            results["branches"] = db.query(Branch).filter(
                or_(
                    Branch.name.ilike(search_term),
                    Branch.country.ilike(search_term),
                    Branch.city.ilike(search_term)
                )
            ).limit(10).all()
        
        if not filters.get("type") or filters["type"] == "department":
            results["departments"] = db.query(Department).filter(
                or_(
                    Department.name.ilike(search_term),
                    Department.code.ilike(search_term)
                )
            ).limit(10).all()
        
        if not filters.get("type") or filters["type"] == "user":
            results["users"] = db.query(User).filter(
                or_(
                    User.full_name.ilike(search_term),
                    User.email.ilike(search_term),
                    User.username.ilike(search_term),
                    User.employee_id.ilike(search_term),
                    User.mobile_number.ilike(search_term)
                )
            ).limit(10).all()
        
        return results
