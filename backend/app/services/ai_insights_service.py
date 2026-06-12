# app/services/ai_insights_service.py
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.organization import Organization
from app.models.department import Department
from app.models.user import User

class AIInsightsService:
    
    @staticmethod
    async def generate_organization_overview(org_id: str, db: Session) -> Dict[str, Any]:
        """Generate AI-powered overview of organization"""
        
        org = db.query(Organization).filter(Organization.id == org_id).first()
        if not org:
            return {}
        
        departments = db.query(Department).filter(Department.organization_id == org_id).all()
        users = db.query(User).filter(User.organization_id == org_id).all()
        
        # Calculate statistics
        total_employees = len(users)
        total_departments = len(departments)
        
        # Department-wise employee count
        dept_stats = {}
        for dept in departments:
            dept_stats[dept.name] = len([u for u in users if u.department_id == dept.id])
        
        # Role distribution
        role_distribution = {}
        for user in users:
            role_distribution[user.role] = role_distribution.get(user.role, 0) + 1
        
        # Generate insights
        insights = {
            "organization_name": org.name,
            "sector": org.sector_category,
            "type": org.sector_type,
            "total_employees": total_employees,
            "total_departments": total_departments,
            "department_stats": dept_stats,
            "role_distribution": role_distribution,
            "key_insights": []
        }
        
        # Generate AI insights
        if total_employees > 1000:
            insights["key_insights"].append("Large enterprise with over 1000 employees")
        elif total_employees > 100:
            insights["key_insights"].append("Mid-sized organization with good growth potential")
        
        if total_departments > 10:
            insights["key_insights"].append("Complex organizational structure with multiple departments")
        
        # Employee growth insight
        insights["key_insights"].append(f"Average of {total_employees // max(total_departments, 1)} employees per department")
        
        return insights
    
    @staticmethod
    async def generate_department_insights(dept_id: str, db: Session) -> Dict[str, Any]:
        """Generate insights for a specific department"""
        
        department = db.query(Department).filter(Department.id == dept_id).first()
        if not department:
            return {}
        
        users = db.query(User).filter(User.department_id == dept_id).all()
        
        # Role breakdown
        roles = {}
        for user in users:
            roles[user.designation or "Staff"] = roles.get(user.designation or "Staff", 0) + 1
        
        return {
            "department_name": department.name,
            "total_members": len(users),
            "role_breakdown": roles,
            "has_manager": department.manager_id is not None,
            "insights": f"Department has {len(users)} members with {len(roles)} distinct roles"
        }
