from sqlalchemy.orm import Session

from app.models.department import Department
from app.schemas.department import DepartmentCreate


def create_department(
    db: Session,
    dept_data: DepartmentCreate
):

    new_department = Department(
        name=dept_data.name,
        description=dept_data.description,
        organization_id=dept_data.organization_id
    )

    db.add(new_department)
    db.commit()
    db.refresh(new_department)

    return new_department


def get_departments(
    db: Session
):

    return db.query(
        Department
    ).all()
