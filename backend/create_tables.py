from app.database.database import engine
from app.database.base import Base

# Import all models
from app.database import models

Base.metadata.create_all(bind=engine)

print("Tables created successfully")
