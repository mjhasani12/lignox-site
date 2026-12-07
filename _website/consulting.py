from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import AwareDatetime, BaseModel, StringConstraints

from db import connect

CONSENT_VERSION = "consulting-contact-v1"
PUBLIC = "id,scan_id,topic,customer_note,status,scheduled_at,created_at,withdrawn_at"
TRANSITIONS = {
    "new": {"contacted", "closed"},
    "contacted": {"scheduled", "closed"},
    "scheduled": {"scheduled", "closed"},
    "closed": set(),
    "withdrawn": set(),
}


class NewRequest(BaseModel):
    topic: Literal["process", "digital", "erp", "organization", "other"]
    note: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=1500)]
    scan_id: UUID | None = None
    allow_contact: Literal[True]


class FollowUp(BaseModel):
    state: Literal["contacted", "scheduled", "closed"]
    scheduled_at: AwareDatetime | None = None


def build_router(current_account, audit, rate_limit):
    router = APIRouter(prefix="/api/v1", tags=["Consulting"])
    Account = Annotated[dict, Depends(current_account)]

    def require_admin(account):
        if account["role"] != "super_admin":
            raise HTTPException(403, "admin_required")

    def record(db, request_id, actor, state):
        db.execute("""
            INSERT INTO consulting_events (request_id,actor_id,state) VALUES (%s,%s,%s)
        """, (request_id, actor, state))
        audit(db, "consulting_" + state, actor)

    @router.get("/consulting/requests")
    def list_requests(account: Account):
        with connect() as db:
            return db.execute(f"""
                SELECT {PUBLIC} FROM consulting_requests WHERE account_id=%s
                ORDER BY created_at DESC LIMIT 50
            """, (account["id"],)).fetchall()

    @router.post("/consulting/requests", status_code=201)
    def create(payload: NewRequest, account: Account, request: Request):
        rate_limit(request, "consulting_request", 5, account["email"])
        with connect() as db:
            if payload.scan_id and not db.execute("""
                SELECT 1 FROM scan_assessments
                WHERE id=%s AND account_id=%s AND completed_at IS NOT NULL
            """, (payload.scan_id, account["id"])).fetchone():
                raise HTTPException(404, "completed_scan_not_found")
            item = db.execute(f"""
                INSERT INTO consulting_requests
                    (account_id,scan_id,topic,customer_note,permission_version)
                VALUES (%s,%s,%s,%s,%s) RETURNING {PUBLIC}
            """, (account["id"], payload.scan_id, payload.topic, payload.note,
                  CONSENT_VERSION)).fetchone()
            record(db, item["id"], account["id"], "new")
            return item

    @router.post("/consulting/requests/{request_id}/withdraw")
    def withdraw(request_id: UUID, account: Account):
        with connect() as db:
            row = db.execute("""
                UPDATE consulting_requests SET status='withdrawn',
                    withdrawn_at=now(),scheduled_at=NULL
                WHERE id=%s AND account_id=%s AND withdrawn_at IS NULL RETURNING id
            """, (request_id, account["id"])).fetchone()
            if not row:
                raise HTTPException(404, "consulting_request_not_found")
            record(db, request_id, account["id"], "withdrawn")
        return {"withdrawn": True}

    @router.get("/admin/consulting/requests")
    def admin_list(account: Account):
        require_admin(account)
        with connect() as db:
            return db.execute("""
                SELECT c.id,c.scan_id,c.topic,c.customer_note,c.status,c.scheduled_at,
                       c.created_at,a.email
                FROM consulting_requests c JOIN accounts a ON c.account_id=a.id
                WHERE c.withdrawn_at IS NULL AND c.status <> 'closed'
                ORDER BY c.created_at ASC LIMIT 100
            """).fetchall()

    @router.post("/admin/consulting/requests/{request_id}/status")
    def follow_up(request_id: UUID, payload: FollowUp, account: Account):
        require_admin(account)
        if payload.state == "scheduled":
            if not payload.scheduled_at or payload.scheduled_at <= datetime.now(timezone.utc):
                raise HTTPException(422, "future_schedule_required")
        elif payload.scheduled_at:
            raise HTTPException(422, "unexpected_schedule")
        with connect() as db:
            current = db.execute("""
                SELECT status FROM consulting_requests WHERE id=%s AND withdrawn_at IS NULL
                FOR UPDATE
            """, (request_id,)).fetchone()
            if not current:
                raise HTTPException(404, "consulting_request_not_found")
            if payload.state not in TRANSITIONS[current["status"]]:
                raise HTTPException(409, "consulting_state_conflict")
            db.execute("""
                UPDATE consulting_requests SET status=%s, scheduled_at=%s WHERE id=%s
            """, (payload.state, payload.scheduled_at, request_id))
            record(db, request_id, account["id"], payload.state)
        return {"status": payload.state}

    return router
