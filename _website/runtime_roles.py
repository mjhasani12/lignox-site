"""Configure the limited website runtime role from the migration process."""

from psycopg import sql

ROLE = sql.Identifier("website_runtime")


def configure(db, password):
    if len(password) < 24:
        raise ValueError("Website runtime credential is too short.")
    account = db.execute("SELECT 1 FROM pg_roles WHERE rolname='website_runtime'").fetchone()
    if not account:
        db.execute(sql.SQL("CREATE ROLE {} NOLOGIN").format(ROLE))
    db.execute(sql.SQL("""ALTER ROLE {} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
                          NOREPLICATION NOBYPASSRLS PASSWORD {}""")
               .format(ROLE, sql.Literal(password)))
    db.execute("GRANT CONNECT ON DATABASE lignox_website TO website_runtime")
    db.execute("GRANT USAGE ON SCHEMA public TO website_runtime")
    db.execute("REVOKE CREATE ON SCHEMA public FROM PUBLIC")
    db.execute("GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO website_runtime")
    db.execute("GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO website_runtime")
    db.execute("REVOKE INSERT,UPDATE,DELETE ON website_migrations FROM website_runtime")
    db.execute("""
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT,INSERT,UPDATE,DELETE
        ON TABLES TO website_runtime
    """)
    db.execute("""
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO website_runtime
    """)
