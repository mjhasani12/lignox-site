from typing import Annotated
from uuid import UUID

from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, StrictInt, StringConstraints

from db import connect

SHORT = Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)]
NOTE = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]


class OrganizationProfile(BaseModel):
    activity: SHORT = ""
    employees: Annotated[StrictInt, Field(ge=0, le=10_000_000)] | None = None
    branches: Annotated[StrictInt, Field(ge=0, le=100_000)] | None = None
    location: SHORT = ""
    business_model: SHORT = ""
    production_model: SHORT = ""
    software: NOTE = ""
    structure: NOTE = ""
    active_units: NOTE = ""
    representative: SHORT = ""
    contact: SHORT = ""


class ProfileUpdate(BaseModel):
    revision: Annotated[StrictInt, Field(ge=0)]
    profile: OrganizationProfile


class PasswordChange(BaseModel):
    current_password: Annotated[str, StringConstraints(min_length=12, max_length=128)]
    new_password: Annotated[str, StringConstraints(min_length=12, max_length=128)]


def build_router(current_account, audit, rate_limit, hasher, cookie_name, secure):
    router = APIRouter(prefix="/api/v1", tags=["Account and organization profile"])
    Account = Annotated[dict, Depends(current_account)]

    @router.get("/organizations/{org_id}/profile")
    def profile(org_id: UUID, account: Account):
        with connect() as db:
            row = db.execute("""
                SELECT o.id,o.profile,o.revision,m.role
                FROM organizations o JOIN memberships m ON m.organization_id=o.id
                WHERE o.id=%s AND m.account_id=%s
            """, (org_id, account["id"])).fetchone()
        if not row:
            raise HTTPException(404, "organization_not_found")
        return row

    @router.put("/organizations/{org_id}/profile")
    def update(org_id: UUID, payload: ProfileUpdate, account: Account):
        with connect() as db:
            if not db.execute("""
                SELECT 1 FROM memberships WHERE account_id=%s AND organization_id=%s
                AND role='owner' FOR KEY SHARE
            """, (account["id"], org_id)).fetchone():
                raise HTTPException(404, "organization_not_found")
            row = db.execute("""
                UPDATE organizations SET profile=%s,revision=revision+1
                WHERE id=%s AND revision=%s RETURNING id,profile,revision
            """, (Jsonb(payload.profile.model_dump()), org_id, payload.revision)).fetchone()
            if not row:
                raise HTTPException(409, "organization_profile_changed")
            audit(db, "organization_profile_updated", account["id"])
        return row

    @router.post("/auth/password/change", status_code=204)
    def change_password(payload: PasswordChange, request: Request,
                        response: Response, account: Account):
        rate_limit(request, "password_change", 6, account["email"])
        with connect() as db:
            current = db.execute("""
                SELECT password_hash FROM accounts WHERE id=%s AND suspended_at IS NULL FOR UPDATE
            """, (account["id"],)).fetchone()
            if not current:
                raise HTTPException(401, "authentication_required")
            try:
                hasher.verify(current["password_hash"], payload.current_password)
            except VerifyMismatchError:
                raise HTTPException(401, "invalid_credentials") from None
            if payload.current_password == payload.new_password:
                raise HTTPException(422, "password_unchanged")
            db.execute("UPDATE accounts SET password_hash=%s WHERE id=%s",
                       (hasher.hash(payload.new_password), account["id"]))
            db.execute("DELETE FROM sessions WHERE account_id=%s", (account["id"],))
            db.execute("DELETE FROM identity_tokens WHERE account_id=%s AND purpose='reset'",
                       (account["id"],))
            audit(db, "password_changed", account["id"])
        response.delete_cookie(cookie_name, secure=secure, httponly=True, samesite="lax")

    return router
