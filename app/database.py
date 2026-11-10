from sqlalchemy import create_engine
from app.config import setting
from sqlalchemy.orm import sessionmaker, DeclarativeBase


engine = create_engine(
    setting.database_url,
    pool_pre_ping=True,
    pool_recycle=1800,
    connect_args={"check_same_thread": False} if setting.database_url.startswith("sqlite") else {},
)

sessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit = False)


class Base(DeclarativeBase):
    pass

def get_db ():
    db = sessionLocal()
    try:
        yield db
    finally:
        db.close()