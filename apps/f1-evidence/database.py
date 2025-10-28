# apps/f1-evidence/database.py
import os
from sqlalchemy import create_engine, MetaData
from sqlalchemy.orm import declarative_base, sessionmaker
from dotenv import load_dotenv
load_dotenv()

user = os.getenv("MSSQL_USER")
pw = os.getenv("MSSQL_PASSWORD")
host = os.getenv("MSSQL_HOST", "localhost")
port = os.getenv("MSSQL_PORT", "1433")
db = os.getenv("MSSQL_DB")
driver = os.getenv("MSSQL_DRIVER", "ODBC Driver 18 for SQL Server")
trust = os.getenv("TRUST_CERT", "yes")

DATABASE_URL = (
    f"mssql+pyodbc://{user}:{pw}@{host}:{port}/{db}"
    f"?driver={driver.replace(' ', '+')}"
    f"&TrustServerCertificate={'yes' if trust.lower()=='yes' else 'no'}"
)

# optional naming conventions help Alembic autogenerate diffs consistently
naming_convention = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}
metadata = MetaData(naming_convention=naming_convention)
Base = declarative_base(metadata=metadata)

engine = create_engine(DATABASE_URL, fast_executemany=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
