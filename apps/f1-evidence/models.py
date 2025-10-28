# apps/f1-evidence/models.py
from sqlalchemy import Column, Integer, String, DateTime
from .database import Base
from datetime import datetime

class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(Integer, primary_key=True)
    case_id = Column(String(64), nullable=False, index=True)
    file_path = Column(String(512), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
