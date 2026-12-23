import logging
from sqlalchemy import inspect, text
from app.database.session import Base, engine
from app.models import models  # noqa: F401


logger = logging.getLogger("socrep.migrations")


def run_migrations() -> None:
    """Create tables if they do not exist and ensure lightweight schema compatibility."""
    logger.info("Running database schema initialization / migrations...")
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    logger.info("Database ready with %d tables: %s", len(tables), ", ".join(sorted(tables)))

    # Ensure WAL mode on SQLite for smoother concurrent reads/writes
    if engine.dialect.name == "sqlite":
        with engine.connect() as conn:
            conn.execute(text("PRAGMA journal_mode=WAL"))
            conn.commit()
