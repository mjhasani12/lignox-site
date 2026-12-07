from typing import Annotated, Literal
from uuid import UUID

from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, StringConstraints

from db import connect


class ErasureRequest(BaseModel):
    password: Annotated[str, StringConstraints(min_length=12, max_length=128)]
    confirm: Literal["ERASE"]


class ApproveErasure(BaseModel):
    confirm: Literal["ERASE"]


def build_router(current_account, audit, rate_limit, hasher):
    router = APIRouter(prefix="/api/v1", tags=["Account privacy"])
    Account = Annotated[dict, Depends(current_account)]

    def require_admin(account):
        if account["role"] != "super_admin":
            raise HTTPException(403, "admin_required")

    @router.get("/auth/erasure")
    def status(account: Account):
        with connect() as db:
            return {"pending": db.execute("""
                SELECT 1 FROM erasure_requests WHERE account_id=%s AND state='pending'
            """, (account["id"],)).fetchone() is not None}

    @router.post("/auth/erasure", status_code=202)
    def request_erasure(payload: ErasureRequest, request: Request, account: Account):
        if account["role"] != "customer":
            raise HTTPException(403, "customer_required")
        rate_limit(request, "account_erasure", 5, account["email"])
        with connect() as db:
            stored = db.execute("""
                SELECT password_hash FROM accounts WHERE id=%s AND suspended_at IS NULL FOR UPDATE
            """, (account["id"],)).fetchone()
            if not stored:
                raise HTTPException(401, "authentication_required")
            try:
                hasher.verify(stored["password_hash"], payload.password)
            except VerifyMismatchError:
                raise HTTPException(401, "invalid_credentials") from None
            requested = db.execute("""
                INSERT INTO erasure_requests (account_id) VALUES (%s)
                ON CONFLICT DO NOTHING RETURNING id
            """, (account["id"],)).fetchone()
            if requested:
                audit(db, "erasure_requested", account["id"])
        return {"pending": True}

    @router.post("/auth/erasure/withdraw")
    def withdraw(account: Account):
        with connect() as db:
            changed = db.execute("""
                UPDATE erasure_requests SET state='withdrawn',resolved_at=now()
                WHERE account_id=%s AND state='pending' RETURNING id
            """, (account["id"],)).fetchone()
            if not changed:
                raise HTTPException(404, "pending_erasure_not_found")
            audit(db, "erasure_withdrawn", account["id"])
        return {"pending": False}

    @router.get("/admin/erasure")
    def queue(account: Account):
        require_admin(account)
        with connect() as db:
            return db.execute("""
                SELECT e.id,a.email,e.created_at FROM erasure_requests e
                JOIN accounts a ON e.account_id=a.id WHERE e.state='pending'
                ORDER BY e.created_at LIMIT 50
            """).fetchall()

    @router.post("/admin/erasure/{request_id}/approve")
    def approve(request_id: UUID, payload: ApproveErasure, account: Account):
        require_admin(account)
        with connect() as db:
            case = db.execute("""
                SELECT a.id FROM erasure_requests e JOIN accounts a ON e.account_id=a.id
                WHERE e.id=%s AND e.state='pending' AND a.role='customer' FOR UPDATE OF a,e
            """, (request_id,)).fetchone()
            if not case:
                raise HTTPException(404, "pending_erasure_not_found")
            customer = case["id"]
            orders = db.execute("""
                SELECT status FROM deep_orders WHERE account_id=%s ORDER BY id FOR UPDATE
            """, (customer,)).fetchall()
            if any(order["status"] in {"review", "approved", "activated"} for order in orders):
                raise HTTPException(409, "retention_review_required")
            memberships = db.execute("""
                SELECT o.id AS organization_id FROM organizations o JOIN memberships m ON m.organization_id=o.id
                WHERE m.account_id=%s AND m.role='owner' ORDER BY o.id FOR UPDATE OF o
            """, (customer,)).fetchall()
            organizations = [membership["organization_id"] for membership in memberships]
            if organizations and db.execute("""
                SELECT 1 FROM memberships WHERE organization_id=ANY(%s) AND account_id<>%s LIMIT 1
            """, (organizations, customer)).fetchone():
                raise HTTPException(409, "organization_ownership_transfer_required")
            db.execute("SELECT id FROM scan_assessments WHERE account_id=%s ORDER BY id FOR UPDATE",
                       (customer,)).fetchall()
            db.execute("SELECT pg_advisory_xact_lock(1163861032)")
            db.execute("""
                UPDATE market_releases m SET withheld_at=coalesce(withheld_at,now())
                FROM scan_assessments s JOIN market_consents c ON c.scan_id=s.id
                WHERE s.account_id=%s AND m.quarter=(date_trunc(
                    'quarter', s.completed_at AT TIME ZONE 'Asia/Tehran'))::date
            """, (customer,))
            db.execute("""
                UPDATE organization_rounds o SET privacy_blocked=true FROM organization_responses r
                WHERE r.round_id=o.id AND r.account_id=%s AND o.closed_at IS NOT NULL
            """, (customer,))
            if organizations:
                db.execute("DELETE FROM organizations WHERE id=ANY(%s)", (organizations,))
            db.execute("DELETE FROM organization_invites WHERE email=%s",
                       (db.execute("SELECT email FROM accounts WHERE id=%s",
                                   (customer,)).fetchone()["email"],))
            db.execute("UPDATE erasure_requests SET state='approved',resolved_at=now() WHERE id=%s",
                       (request_id,))
            db.execute("DELETE FROM accounts WHERE id=%s", (customer,))
            audit(db, "erasure_approved", account["id"])
        return {"erased": True}

    return router
