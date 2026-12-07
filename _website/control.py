from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, StrictInt, StringConstraints

from db import connect

Slug = Annotated[str, StringConstraints(pattern=r"^[a-z0-9][a-z0-9-]{0,62}$")]
SCOPE = "slug,title,kind,state,revision,updated_at,published_at"


class AccountState(BaseModel):
    suspended: bool


class ContentRevision(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=16000)]
    kind: Literal["article", "notice", "service", "faq", "roadmap"]
    state: Literal["draft", "published"]
    revision: Annotated[StrictInt, Field(ge=0)]


def build_router(current_account, audit):
    router = APIRouter(prefix="/api/v1", tags=["Control and content"])
    Account = Annotated[dict, Depends(current_account)]

    def require_admin(account):
        if account["role"] != "super_admin":
            raise HTTPException(403, "admin_required")

    @router.get("/admin/overview")
    def overview(account: Account):
        require_admin(account)
        with connect() as db:
            return db.execute("""
                SELECT (SELECT count(*) FROM accounts WHERE verified_at IS NOT NULL
                            AND suspended_at IS NULL) AS active_accounts,
                       (SELECT count(*) FROM organizations) AS organizations,
                       (SELECT count(*) FROM scan_assessments
                            WHERE completed_at IS NOT NULL) AS completed_scans,
                       (SELECT count(*) FROM deep_assessments
                            WHERE completed_at IS NOT NULL) AS completed_deep,
                       (SELECT count(*) FROM deep_orders WHERE status='review') AS pending_receipts,
                       (SELECT count(*) FROM consulting_requests WHERE withdrawn_at IS NULL
                            AND status IN ('new','contacted','scheduled')) AS active_consulting,
                       (SELECT count(*) FROM mail_jobs WHERE state='failed') AS mail_failures
            """).fetchone()

    @router.get("/admin/accounts")
    def accounts(account: Account, limit: Annotated[int, Query(ge=1, le=100)] = 25,
                 offset: Annotated[int, Query(ge=0, le=50000)] = 0):
        require_admin(account)
        with connect() as db:
            return db.execute("""
                SELECT id,email,role,verified_at,suspended_at FROM accounts
                ORDER BY email LIMIT %s OFFSET %s
            """, (limit, offset)).fetchall()

    @router.put("/admin/accounts/{account_id}/state")
    def change_account(account_id: UUID, payload: AccountState, account: Account):
        require_admin(account)
        with connect() as db:
            row = db.execute("""
                UPDATE accounts SET suspended_at=CASE WHEN %s
                  THEN coalesce(suspended_at,now()) ELSE NULL END
                WHERE id=%s AND role='customer' RETURNING id,suspended_at
            """, (payload.suspended, account_id)).fetchone()
            if not row:
                raise HTTPException(404, "customer_not_found")
            if payload.suspended:
                db.execute("DELETE FROM sessions WHERE account_id=%s", (account_id,))
                db.execute("DELETE FROM identity_tokens WHERE account_id=%s", (account_id,))
                db.execute("""
                    UPDATE mail_jobs SET state='failed',encrypted_body=NULL,lease=NULL
                    WHERE account_id=%s AND state IN ('queued','sending')
                """, (account_id,))
            audit(db, "customer_suspended" if payload.suspended else "customer_restored", account["id"])
        return row

    @router.get("/admin/organizations")
    def organizations(account: Account, limit: Annotated[int, Query(ge=1, le=100)] = 25,
                      offset: Annotated[int, Query(ge=0, le=50000)] = 0):
        require_admin(account)
        with connect() as db:
            return db.execute("""
                SELECT id,name,industry,created_at FROM organizations
                ORDER BY created_at DESC,id LIMIT %s OFFSET %s
            """, (limit, offset)).fetchall()

    @router.get("/content")
    def published():
        with connect() as db:
            return db.execute(f"""
                SELECT {SCOPE} FROM website_content WHERE state='published'
                ORDER BY published_at DESC,slug LIMIT 50
            """).fetchall()

    @router.get("/content/{slug}")
    def public_article(slug: Slug):
        with connect() as db:
            row = db.execute(f"""
                SELECT {SCOPE},body FROM website_content WHERE slug=%s AND state='published'
            """, (slug,)).fetchone()
        if not row:
            raise HTTPException(404, "content_not_found")
        return row

    @router.get("/admin/content")
    def content_index(account: Account):
        require_admin(account)
        with connect() as db:
            return db.execute(f"SELECT {SCOPE},body FROM website_content ORDER BY updated_at DESC LIMIT 100").fetchall()

    @router.put("/admin/content/{slug}")
    def update_content(slug: Slug, payload: ContentRevision, account: Account):
        require_admin(account)
        published_state = payload.state == "published"
        with connect() as db:
            if payload.revision == 0:
                row = db.execute(f"""
                    INSERT INTO website_content (slug,title,body,kind,state,revision,published_at)
                    VALUES (%s,%s,%s,%s,%s,1,CASE WHEN %s THEN now() END)
                    ON CONFLICT DO NOTHING RETURNING {SCOPE}
                """, (slug, payload.title, payload.body, payload.kind, payload.state,
                      published_state)).fetchone()
            else:
                row = db.execute(f"""
                    UPDATE website_content SET title=%s,body=%s,kind=%s,state=%s,revision=revision+1,
                        updated_at=now(),published_at=CASE WHEN %s THEN coalesce(published_at,now()) END
                    WHERE slug=%s AND revision=%s RETURNING {SCOPE}
                """, (payload.title, payload.body, payload.kind, payload.state,
                      published_state, slug, payload.revision)).fetchone()
            if not row:
                raise HTTPException(409, "content_revision_conflict")
            audit(db, "content_updated", account["id"])
        return row

    return router
