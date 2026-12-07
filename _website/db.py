import os
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from runtime_roles import configure


def connect():
    return psycopg.connect(os.environ["WEBSITE_DATABASE_URL"], row_factory=dict_row,
                           connect_timeout=5)


def migrate():
    with connect() as db:
        db.execute("SELECT pg_advisory_xact_lock(1163861031)")
        db.execute("""
            CREATE TABLE IF NOT EXISTS website_migrations (
                version text PRIMARY KEY,
                applied_at timestamptz NOT NULL DEFAULT now()
            )
        """)
        for path in sorted(Path(__file__).with_name("migrations").glob("*.sql")):
            if db.execute("SELECT 1 FROM website_migrations WHERE version=%s",
                          (path.name,)).fetchone():
                continue
            db.execute(path.read_text(encoding="utf-8-sig"))
            db.execute("INSERT INTO website_migrations (version) VALUES (%s)", (path.name,))
        if password := os.getenv("WEBSITE_RUNTIME_PASSWORD"):
            configure(db, password)


if __name__ == "__main__":
    migrate()
