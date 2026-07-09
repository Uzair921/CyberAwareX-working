from sqlalchemy.orm import Session
from app.models.organization import Organization
from app.schemas.organization import OrganizationCreate

def create_organization(db: Session, org_data: OrganizationCreate):
    existing_org = db.query(Organization).filter(Organization.name == org_data.name).first()
    if existing_org:
        return None

    new_org = Organization(
        name=org_data.name,
        legal_name=org_data.legal_name,
        display_name=org_data.display_name,
        logo_url=org_data.logo_url,
        description=org_data.description,
        entity_type=org_data.entity_type,
        sector=org_data.sector,
        custom_sector=org_data.custom_sector,
        classification_type=org_data.classification_type,
        hq_country=org_data.hq_country,
        hq_city=org_data.hq_city,
        hq_address=org_data.hq_address,
        is_multinational=org_data.is_multinational,
        primary_email=org_data.primary_email,
        secondary_email=org_data.secondary_email,
        primary_phone=org_data.primary_phone,
        mobile=org_data.mobile,
        website=org_data.website,
        established_year=org_data.established_year,
        is_active=org_data.is_active,
        notes=org_data.notes
    )

    db.add(new_org)
    db.commit()
    db.refresh(new_org)
    return new_org

def get_all_organizations(db: Session):
    return db.query(Organization).all()
