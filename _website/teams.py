import secrets
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, StringConstraints

from db import connect

GROUP_MIN = 3


class Invite(BaseModel):
    email: EmailStr


class Accept(BaseModel):
    code: Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9_-]{43}$")]


class Transfer(BaseModel):
    member_id: UUID


class NewRound(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=140)]


class Contribution(BaseModel):
    assessment_id: UUID
    share_aggregate: bool


def membership(db, organization_id, account_id, owner=False):
    row = db.execute("""
        SELECT role FROM memberships WHERE account_id=%s AND organization_id=%s FOR KEY SHARE
    """, (account_id, organization_id)).fetchone()
    if not row or (owner and row["role"] != "owner"):
        raise HTTPException(404, "organization_not_found")
    return row


def build_router(current_account, audit, digest, rate_limit):
    router = APIRouter(prefix="/api/v1", tags=["Organization teams"])
    Account = Annotated[dict, Depends(current_account)]

    @router.get("/organizations/{org_id}/members")
    def list_members(org_id: UUID, account: Account):
        with connect() as db:
            membership(db, org_id, account["id"], owner=True)
            return db.execute("""
                SELECT a.id,a.email,m.role FROM memberships m JOIN accounts a ON m.account_id=a.id
                WHERE m.organization_id=%s ORDER BY a.email LIMIT 100
            """, (org_id,)).fetchall()

    @router.post("/organizations/{org_id}/invitations", status_code=201)
    def invite(org_id: UUID, payload: Invite, account: Account, request: Request):
        rate_limit(request, "org_invite", 8, account["email"])
        token = secrets.token_urlsafe(32)
        with connect() as db:
            membership(db, org_id, account["id"], owner=True)
            db.execute("""
                INSERT INTO organization_invites VALUES (%s,%s,%s,now()+interval '7 days',now())
                ON CONFLICT (organization_id,email) DO UPDATE SET
                    token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at,created_at=now()
            """, (digest(token), org_id, payload.email.lower()))
            audit(db, "organization_invite_created", account["id"])
        return {"code": token}

    @router.post("/organizations/invitations/accept")
    def accept(payload: Accept, account: Account, request: Request):
        rate_limit(request, "org_invite_accept", 10, account["email"])
        with connect() as db:
            invite = db.execute("""
                DELETE FROM organization_invites
                WHERE token_hash=%s AND email=%s AND expires_at>now() RETURNING organization_id
            """, (digest(payload.code), account["email"])).fetchone()
            if not invite:
                raise HTTPException(404, "invitation_not_found")
            db.execute("""
                INSERT INTO memberships (account_id,organization_id,role) VALUES (%s,%s,'member')
                ON CONFLICT DO NOTHING
            """, (account["id"], invite["organization_id"]))
            audit(db, "organization_invite_accepted", account["id"])
        return invite

    @router.delete("/organizations/{org_id}/members/{member_id}", status_code=204)
    def remove_member(org_id: UUID, member_id: UUID, account: Account):
        with connect() as db:
            membership(db, org_id, account["id"], owner=True)
            changed = db.execute("""
                DELETE FROM memberships WHERE account_id=%s AND organization_id=%s
                AND role='member' RETURNING account_id
            """, (member_id, org_id)).fetchone()
            if not changed:
                raise HTTPException(404, "member_not_found")
            db.execute("""
                UPDATE organization_rounds o SET privacy_blocked=true
                FROM organization_responses r WHERE r.round_id=o.id AND o.organization_id=%s
                    AND r.account_id=%s AND o.closed_at IS NOT NULL
            """, (org_id, member_id))
            db.execute("""
                DELETE FROM organization_responses r USING organization_rounds o
                WHERE r.round_id=o.id AND o.organization_id=%s AND r.account_id=%s
            """, (org_id, member_id))
            audit(db, "organization_member_removed", account["id"])

    @router.post("/organizations/{org_id}/transfer-owner")
    def transfer(org_id: UUID, payload: Transfer, account: Account):
        with connect() as db:
            if not db.execute("SELECT id FROM organizations WHERE id=%s FOR UPDATE",
                              (org_id,)).fetchone():
                raise HTTPException(404, "organization_not_found")
            membership(db, org_id, account["id"], owner=True)
            promoted = db.execute("""
                UPDATE memberships m SET role='owner' FROM accounts a
                WHERE m.account_id=a.id AND m.account_id=%s AND m.organization_id=%s
                  AND m.role='member' AND a.suspended_at IS NULL RETURNING m.account_id
            """, (payload.member_id, org_id)).fetchone()
            if not promoted:
                raise HTTPException(404, "member_not_found")
            db.execute("""
                UPDATE memberships SET role='member' WHERE account_id=%s AND organization_id=%s
            """, (account["id"], org_id))
            audit(db, "organization_owner_transferred", account["id"])
        return {"transferred": True}

    @router.get("/organizations/{org_id}/rounds")
    def rounds(org_id: UUID, account: Account):
        with connect() as db:
            membership(db, org_id, account["id"])
            return db.execute("""
                SELECT id,title,created_at,closed_at FROM organization_rounds
                WHERE organization_id=%s ORDER BY created_at DESC LIMIT 50
            """, (org_id,)).fetchall()

    @router.post("/organizations/{org_id}/rounds", status_code=201)
    def new_round(org_id: UUID, payload: NewRound, account: Account):
        with connect() as db:
            membership(db, org_id, account["id"], owner=True)
            row = db.execute("""
                INSERT INTO organization_rounds (organization_id,title) VALUES (%s,%s)
                RETURNING id,title,created_at
            """, (org_id, payload.title)).fetchone()
            audit(db, "organization_round_created", account["id"])
        return row

    @router.post("/organizations/{org_id}/rounds/{round_id}/close")
    def close(org_id: UUID, round_id: UUID, account: Account):
        with connect() as db:
            membership(db, org_id, account["id"], owner=True)
            row = db.execute("""
                UPDATE organization_rounds SET closed_at=now()
                WHERE id=%s AND organization_id=%s AND closed_at IS NULL RETURNING closed_at
            """, (round_id, org_id)).fetchone()
            if not row:
                raise HTTPException(404, "open_round_not_found")
            audit(db, "organization_round_closed", account["id"])
        return row

    @router.put("/organizations/{org_id}/rounds/{round_id}/contribution")
    def contribute(org_id: UUID, round_id: UUID, payload: Contribution, account: Account):
        if not payload.share_aggregate:
            raise HTTPException(422, "aggregate_permission_required")
        with connect() as db:
            membership(db, org_id, account["id"])
            session = db.execute("""
                SELECT id,created_at FROM organization_rounds
                WHERE id=%s AND organization_id=%s AND closed_at IS NULL FOR UPDATE
            """, (round_id, org_id)).fetchone()
            if not session:
                raise HTTPException(404, "open_round_not_found")
            if not db.execute("""
                SELECT 1 FROM scan_assessments WHERE id=%s AND account_id=%s
                  AND completed_at>= %s
            """, (payload.assessment_id, account["id"], session["created_at"])).fetchone():
                raise HTTPException(404, "eligible_scan_not_found")
            db.execute("""
                INSERT INTO organization_responses (round_id,account_id,scan_id)
                VALUES (%s,%s,%s) ON CONFLICT (round_id,account_id)
                DO UPDATE SET scan_id=EXCLUDED.scan_id,submitted_at=now()
            """, (round_id, account["id"], payload.assessment_id))
            audit(db, "organization_round_contributed", account["id"])
        return {"submitted": True}

    @router.delete("/organizations/{org_id}/rounds/{round_id}/contribution", status_code=204)
    def withdraw_contribution(org_id: UUID, round_id: UUID, account: Account):
        with connect() as db:
            membership(db, org_id, account["id"])
            db.execute("""
                UPDATE organization_rounds o SET privacy_blocked=true
                FROM organization_responses r WHERE r.round_id=o.id AND o.id=%s AND o.organization_id=%s
                    AND r.account_id=%s AND o.closed_at IS NOT NULL
            """, (round_id, org_id, account["id"]))
            db.execute("""
                DELETE FROM organization_responses r USING organization_rounds o
                WHERE r.round_id=o.id AND o.id=%s AND o.organization_id=%s AND r.account_id=%s
            """, (round_id, org_id, account["id"]))
            audit(db, "organization_round_withdrawn", account["id"])

    @router.get("/organizations/{org_id}/rounds/{round_id}/aggregate")
    def aggregate(org_id: UUID, round_id: UUID, account: Account):
        with connect() as db:
            membership(db, org_id, account["id"])
            item = db.execute("""
                SELECT closed_at,privacy_blocked FROM organization_rounds WHERE id=%s AND organization_id=%s FOR SHARE
            """, (round_id, org_id)).fetchone()
            if not item:
                raise HTTPException(404, "round_not_found")
            if item["privacy_blocked"]:
                return {"status": "withheld_after_revocation", "cohorts": []}
            if not item["closed_at"]:
                return {"status": "collecting", "cohorts": []}
            rows = db.execute("""
                SELECT s.fingerprint,s.intake->>'industry' AS industry,
                    s.intake->>'productionType' AS production_type,s.result->'indices' AS scores
                FROM organization_responses r
                JOIN memberships m ON m.account_id=r.account_id AND m.organization_id=%s
                JOIN scan_assessments s ON r.scan_id=s.id AND s.account_id=r.account_id
                WHERE r.round_id=%s
            """, (org_id, round_id)).fetchall()
        groups = {}
        for row in rows:
            key = row["fingerprint"], row["industry"], row["production_type"]
            groups.setdefault(key, []).append(row)
        cohorts = []
        for (fingerprint, industry, activity), members in groups.items():
            if len(members) < GROUP_MIN:
                continue
            metrics = []
            for code in ("OHI", "OMI", "DMI", "ARI", "ERI", "ENI"):
                values = [item["scores"][code]["value"] for item in members
                          if item["scores"][code]["value"] is not None]
                if len(values) >= GROUP_MIN:
                    metrics.append({"id": code, "n": len(values),
                                    "average": round(sum(values) / len(values)),
                                    "scoreSpread": max(values) - min(values)})
            if metrics:
                cohorts.append({"fingerprint": fingerprint, "industry": industry,
                                "activity": activity, "respondents": len(members), "metrics": metrics})
        return {"status": "available" if cohorts else "insufficient_comparable_evidence", "cohorts": cohorts}

    return router
