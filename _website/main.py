import hashlib
import hmac
import os
import secrets
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

import psycopg
import pyotp
from psycopg.types.json import Jsonb
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field, StrictInt, StringConstraints

from bank_admin import build_router as build_bank_router
from briefing import build_router as build_briefing_router
from commerce import build_router as build_commerce_router
from consulting import build_router as build_consulting_router
from control import build_router as build_control_router
from db import connect
from deep import build_router as build_deep_router
import mail
import mfa
from diagnostics import build_scan_readout
from insights import build_router as build_insights_router
from account_profile import build_router as build_profile_router
from privacy import build_router as build_privacy_router
from reports import scan_report
from scoring import ScanUnavailable, score
from teams import build_router as build_team_router

hasher = PasswordHasher()
dummy_hash = hasher.hash(secrets.token_urlsafe(32))
origin = os.environ.get("WEBSITE_ORIGIN", "http://localhost:8000").rstrip("/")
secure = origin.startswith("https://")
cookie_name = "__Host-lx_session" if secure else "lx_dev_session"
session_seconds = 8 * 60 * 60


@asynccontextmanager
async def lifespan(app):
    if os.getenv("WEBSITE_ENV", "development") != "development" and not secure:
        raise RuntimeError("HTTPS origin is required outside development")
    yield


app = FastAPI(title="LignoX Website", version="1", lifespan=lifespan, docs_url=None, redoc_url=None)


@app.exception_handler(RequestValidationError)
async def validation_error(request, error):
    return JSONResponse({"detail": "invalid_input"}, status_code=422)


@app.middleware("http")
async def request_policy(request, call_next):
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        if request.headers.get("origin") != origin:
            return Response('{"detail":"origin_denied"}', status_code=403,
                            media_type="application/json")
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Robots-Tag"] = "noindex"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    )
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


def digest(value: str):
    return hashlib.sha256(value.encode()).digest()


def audit(db, event, account=None):
    db.execute("INSERT INTO audit_events (actor_id, event) VALUES (%s, %s)",
               (account, event))


def rate_limit(request, scope, limit, email=""):
    peer = request.client.host if request.client else "unknown"
    keys = [(peer, limit * 5)]
    if email:
        keys.append((email, limit))
    with connect() as db:
        for subject, maximum in keys:
            key = digest(f"{scope}:{subject}").hex()
            row = db.execute("""
                INSERT INTO request_limits VALUES (%s, now() + interval '15 minutes', 1)
                ON CONFLICT (key) DO UPDATE SET
                    hits = CASE WHEN request_limits.expires_at <= now() THEN 1
                                ELSE request_limits.hits + 1 END,
                    expires_at = CASE WHEN request_limits.expires_at <= now()
                                    THEN EXCLUDED.expires_at ELSE request_limits.expires_at END
                RETURNING hits
            """, (key,)).fetchone()
            if row["hits"] > maximum:
                db.commit()
                raise HTTPException(429, "rate_limited")


def issue(db, account_id, purpose):
    token = secrets.token_urlsafe(32)
    db.execute("""
        INSERT INTO identity_tokens VALUES (%s, %s, %s, now() + interval '30 minutes')
    """, (digest(token), account_id, purpose))
    return token


def current_account(request: Request):
    token = request.cookies.get(cookie_name)
    if token:
        with connect() as db:
            row = db.execute("""
                SELECT a.id, a.email, a.role FROM sessions AS s JOIN accounts AS a
                    ON a.id=s.account_id
                WHERE s.token_hash=%s AND s.expires_at>now() AND a.verified_at IS NOT NULL AND a.suspended_at IS NULL
            """, (digest(token),)).fetchone()
            if row:
                return row
    raise HTTPException(401, "authentication_required")


Account = Annotated[dict, Depends(current_account)]
Password = Annotated[str, StringConstraints(min_length=12, max_length=128)]
Token = Annotated[str, StringConstraints(min_length=40, max_length=64)]


class Address(BaseModel):
    email: EmailStr


class Credentials(Address):
    password: Password


class Login(Credentials):
    otp: Annotated[str, StringConstraints(pattern=r"^[0-9]{6}$")] | None = None


class IdentityToken(BaseModel):
    token: Token


class PasswordReset(IdentityToken):
    password: Password


class Organization(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    industry: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = ""


@app.get("/api/v1/health")
def health():
    try:
        with connect() as db:
            db.execute("SELECT 1 FROM accounts LIMIT 1")
    except psycopg.Error:
        raise HTTPException(503, "database_unavailable") from None
    return {"status": "ready"}


@app.post("/api/v1/auth/register", status_code=202)
def register(payload: Address, request: Request):
    email = payload.email.lower()
    rate_limit(request, "register", 4, email)
    with connect() as db:
        db.execute("""
            INSERT INTO accounts (email, password_hash) VALUES (%s,%s)
            ON CONFLICT (email) DO NOTHING
        """, (email, dummy_hash))
    return request_identity_link(email, "verify")


def request_identity_link(email, purpose):
    if not mail.configured():
        raise HTTPException(503, "mail_unavailable")
    verified = purpose == "reset"
    with connect() as db:
        account = db.execute("""
            SELECT id FROM accounts WHERE email=%s AND (verified_at IS NOT NULL)=%s AND suspended_at IS NULL
        """, (email, verified)).fetchone()
        if account:
            token = issue(db, account["id"], purpose)
            mail.enqueue_identity(db, account["id"], purpose, token)

    return {"accepted": True}


@app.post("/api/v1/auth/verification/request", status_code=202)
def resend(payload: Address, request: Request):
    email = payload.email.lower()
    rate_limit(request, "verify_request", 4, email)
    return request_identity_link(email, "verify")


def consume_identity_token(db, token, purpose):
    token_hash = digest(token)
    row = db.execute("""
        SELECT a.id FROM accounts a JOIN identity_tokens t ON t.account_id=a.id AND a.suspended_at IS NULL
        WHERE t.token_hash=%s AND t.purpose=%s AND t.expires_at>now()
        FOR UPDATE OF a
    """, (token_hash, purpose)).fetchone()
    if row:
        consumed = db.execute("""
            DELETE FROM identity_tokens WHERE token_hash=%s AND expires_at>now()
            RETURNING account_id
        """, (token_hash,)).fetchone()
        if consumed:
            db.execute("DELETE FROM identity_tokens WHERE account_id=%s AND purpose=%s",
                       (row["id"], purpose))
            return row["id"]
    raise HTTPException(400, "invalid_or_expired_token")


@app.post("/api/v1/auth/verify")
def verify(payload: PasswordReset, request: Request):
    rate_limit(request, "verify", 10)
    with connect() as db:
        account_id = consume_identity_token(db, payload.token, "verify")
        db.execute("UPDATE accounts SET verified_at=now(), password_hash=%s WHERE id=%s",
                   (hasher.hash(payload.password), account_id))
        audit(db, "email_verified", account_id)
    return {"verified": True}


@app.post("/api/v1/auth/password/request", status_code=202)
def request_reset(payload: Address, request: Request):
    email = payload.email.lower()
    rate_limit(request, "reset_request", 4, email)
    return request_identity_link(email, "reset")


@app.post("/api/v1/auth/password/reset")
def reset(payload: PasswordReset, request: Request):
    rate_limit(request, "reset", 10)
    with connect() as db:
        account_id = consume_identity_token(db, payload.token, "reset")
        db.execute("UPDATE accounts SET password_hash=%s WHERE id=%s",
                   (hasher.hash(payload.password), account_id))
        db.execute("DELETE FROM sessions WHERE account_id=%s", (account_id,))
        audit(db, "password_reset", account_id)
    return {"reset": True}


def check_mfa(account, otp):
    secret = mfa.load(account["mfa_secret"])
    if not secret:
        return None
    generator = pyotp.TOTP(secret)
    counter = int(time.time()) // generator.interval
    for candidate in (counter, counter - 1, counter + 1):
        if candidate > account["mfa_counter"] and hmac.compare_digest(
            generator.generate_otp(candidate), otp or ""
        ):
            return candidate
    return None


@app.post("/api/v1/auth/login")
def login(payload: Login, request: Request, response: Response):
    email = payload.email.lower()
    rate_limit(request, "login", 10, email)
    with connect() as db:
        account = db.execute("SELECT * FROM accounts WHERE email=%s FOR UPDATE",
                             (email,)).fetchone()
        try:
            hasher.verify(account["password_hash"] if account else dummy_hash, payload.password)
            valid = account is not None and account["verified_at"] is not None and account["suspended_at"] is None
        except VerifyMismatchError:
            valid = False
        if valid and account["role"] == "super_admin":
            counter = check_mfa(account, payload.otp)
            valid = counter is not None
            if valid:
                db.execute("UPDATE accounts SET mfa_counter=%s WHERE id=%s",
                           (counter, account["id"]))
        if not valid:
            audit(db, "login_failed", account["id"] if account else None)
            db.commit()
            raise HTTPException(401, "invalid_credentials")
        token = secrets.token_urlsafe(32)
        previous = request.cookies.get(cookie_name)
        if previous:
            db.execute("DELETE FROM sessions WHERE token_hash=%s", (digest(previous),))
        db.execute("INSERT INTO sessions VALUES (%s,%s,now() + interval '8 hours')",
                   (digest(token), account["id"]))
        audit(db, "login", account["id"])
    response.set_cookie(cookie_name, token, max_age=session_seconds, secure=secure,
                        httponly=True, samesite="lax", path="/")
    return {"authenticated": True}


@app.post("/api/v1/auth/logout", status_code=204)
def logout(request: Request, response: Response, account: Account, all_devices: bool = False):
    with connect() as db:
        if all_devices:
            db.execute("DELETE FROM sessions WHERE account_id=%s", (account["id"],))
        else:
            db.execute("DELETE FROM sessions WHERE token_hash=%s",
                       (digest(request.cookies[cookie_name]),))
        audit(db, "logout_all" if all_devices else "logout", account["id"])
    response.delete_cookie(cookie_name, secure=secure, httponly=True, samesite="lax")


@app.get("/api/v1/auth/me")
def me(account: Account):
    return account


@app.get("/api/v1/organizations")
def organizations(account: Account, limit: int = 50, offset: int = 0):
    if not 1 <= limit <= 100 or offset < 0:
        raise HTTPException(422, "invalid_pagination")
    with connect() as db:
        return db.execute("""
            SELECT o.id, o.name, o.industry, m.role FROM organizations o
            JOIN memberships m ON m.organization_id=o.id
            WHERE m.account_id=%s ORDER BY o.created_at, o.id LIMIT %s OFFSET %s
        """, (account["id"], limit, offset)).fetchall()


@app.post("/api/v1/organizations", status_code=201)
def create_organization(payload: Organization, account: Account):
    with connect() as db:
        org = db.execute("""
            INSERT INTO organizations (name, industry) VALUES (%s,%s)
            RETURNING id, name, industry
        """, (payload.name, payload.industry)).fetchone()
        db.execute("INSERT INTO memberships VALUES (%s,%s,'owner')",
                   (account["id"], org["id"]))
        audit(db, "organization_created", account["id"])
    return org


@app.get("/api/v1/organizations/{org_id}")
def get_organization(org_id: UUID, account: Account):
    with connect() as db:
        org = db.execute("""
            SELECT o.id, o.name, o.industry, m.role FROM organizations o
            JOIN memberships m ON m.organization_id=o.id
            WHERE m.account_id=%s AND o.id=%s
        """, (account["id"], org_id)).fetchone()
    if not org:
        raise HTTPException(404, "organization_not_found")
    return org


@app.get("/api/v1/admin/access")
def admin_access(account: Account):
    if account["role"] != "super_admin":
        raise HTTPException(403, "admin_required")
    return {"authorized": True}


@app.get("/account", include_in_schema=False)
def account_redirect():
    return RedirectResponse("/account/")


app.mount("/report-charts/vendor", StaticFiles(directory=Path(__file__).resolve().parents[1]
          / "assets/vendor/echarts"), name="report-charts-vendor")
for static_name in ("design-v3", "fonts", "img", "p7"):
    app.mount(f"/assets/{static_name}", StaticFiles(
        directory=Path(__file__).resolve().parents[1] / "assets" / static_name
    ), name=f"design-{static_name}")

app.mount("/account", StaticFiles(directory=Path(__file__).with_name("ui"), html=True),
          name="account")

guest_cookie = "__Host-lx_scan" if secure else "lx_dev_scan"
guest_lifetime = 7 * 24 * 60 * 60
required_fields = {"industry", "employees", "productionType", "software", "role"}


class ScanIntake(BaseModel):
    intake: Annotated[dict[str, str | list[str]], Field(max_length=20)]


class ScanAnswer(BaseModel):
    revision: int
    question: Annotated[str, StringConstraints(max_length=30)]
    value: StrictInt | Literal["unknown", "not_applicable"]


class ScanRevision(BaseModel):
    revision: int


def evaluate(intake, answers):
    try:
        return score(intake, answers)
    except ScanUnavailable:
        raise HTTPException(503, "scoring_unavailable") from None


def scan_owner(request):
    try:
        return current_account(request)["id"]
    except HTTPException as error:
        if error.status_code != 401:
            raise
        return None


def scan_row(db, assessment_id, request, account, lock=False):
    key = request.cookies.get(guest_cookie)
    row = db.execute("""
        SELECT * FROM scan_assessments WHERE id=%s AND (
            account_id=%s OR (
                guest_hash=%s AND created_at>now() - interval '7 days'
            )
        )
    """ + (" FOR UPDATE" if lock else ""),
    (assessment_id, account, digest(key) if key else None)).fetchone()
    if not row:
        raise HTTPException(404, "assessment_not_found")
    return row


def scan_state(row, snapshot=None):
    state = {"id": row["id"], "revision": row["revision"], "result": row["result"],
             "intake": row["intake"], "answers": row["answers"],
             "guest": row["account_id"] is None, "questions": []}
    if row["result"] is None:
        snapshot = snapshot or evaluate(row["intake"], row["answers"])
        if row["fingerprint"] not in (snapshot["model"], *snapshot.get("previousModels", [])):
            raise HTTPException(409, "model_version_unavailable")
        state["questions"] = snapshot["questions"]
    return state


@app.get("/api/v1/scan/intake")
def scan_fields(request: Request):
    rate_limit(request, "scan_fields", 40)
    return {"fields": evaluate({}, {})["fields"], "required": sorted(required_fields)}


@app.post("/api/v1/scan", status_code=201)
def start_scan(payload: ScanIntake, request: Request, response: Response):
    rate_limit(request, "scan_create", 8)
    fields = evaluate({}, {})["fields"]
    for field, value in payload.intake.items():
        spec = fields.get(field)
        if not spec:
            raise HTTPException(422, "invalid_intake")
        allowed = {option[0] for option in spec["options"]}
        if spec.get("multi"):
            valid = isinstance(value, list) and len(value) <= len(allowed) and all(
                item in allowed for item in value)
        else:
            valid = isinstance(value, str) and value in allowed
        if not valid:
            raise HTTPException(422, "invalid_intake")
    if not required_fields.issubset(payload.intake):
        raise HTTPException(422, "incomplete_intake")
    owner = scan_owner(request)
    guest = None if owner else request.cookies.get(guest_cookie) or secrets.token_urlsafe(32)
    snapshot = evaluate(payload.intake, {})
    with connect() as db:
        row = db.execute("""
            INSERT INTO scan_assessments (account_id, guest_hash, intake, fingerprint)
            VALUES (%s,%s,%s,%s) RETURNING *
        """, (owner, digest(guest) if guest else None, Jsonb(payload.intake), snapshot["model"])).fetchone()
        result = scan_state(row, snapshot)
    if guest:
        response.set_cookie(guest_cookie, guest, max_age=guest_lifetime, secure=secure,
                            httponly=True, samesite="lax", path="/")
    return result


@app.get("/api/v1/scan")
def list_scans(request: Request):
    owner = scan_owner(request)
    key = request.cookies.get(guest_cookie)
    with connect() as db:
        return db.execute("""
            SELECT id, created_at, completed_at, account_id IS NULL AS guest FROM scan_assessments
            WHERE account_id=%s OR (guest_hash=%s AND created_at>now() - interval '7 days')
            ORDER BY created_at DESC LIMIT 50
        """, (owner, digest(key) if key else None)).fetchall()


@app.get("/api/v1/scan/{assessment_id}")
def get_scan(assessment_id: UUID, request: Request):
    rate_limit(request, "scan_read", 100)
    owner = scan_owner(request)
    with connect() as db:
        return scan_state(scan_row(db, assessment_id, request, owner))


@app.put("/api/v1/scan/{assessment_id}/answer")
def answer_scan(assessment_id: UUID, payload: ScanAnswer, request: Request):
    rate_limit(request, "scan_answer", 240)
    owner = scan_owner(request)
    with connect() as db:
        row = scan_row(db, assessment_id, request, owner, lock=True)
        if row["revision"] != payload.revision or row["result"] is not None:
            raise HTTPException(409, "assessment_changed")
        state = scan_state(row)
        question = next((q for q in state["questions"] if q["id"] == payload.question), None)
        if not question:
            raise HTTPException(422, "question_not_applicable")
        value = payload.value
        if isinstance(value, int):
            valid = (1 <= value <= 5 if question["answerType"] == "likert5"
                     else 0 <= value < len(question["scale"]["options"]))
            if not valid:
                raise HTTPException(422, "invalid_answer")
            answer = {"v": value}
        else:
            answer = {"dk": True} if value == "unknown" else {"na": True}
        row["answers"][payload.question] = answer
        result = evaluate(row["intake"], row["answers"])
        active = {q["id"] for q in result["questions"]}
        answers = {k: v for k, v in row["answers"].items() if k in active}
        updated = db.execute("""
            UPDATE scan_assessments SET answers=%s, revision=revision+1 WHERE id=%s RETURNING *
        """, (Jsonb(answers), assessment_id)).fetchone()
        return scan_state(updated, result)


@app.post("/api/v1/scan/{assessment_id}/complete")
def complete_scan(assessment_id: UUID, payload: ScanRevision, request: Request):
    rate_limit(request, "scan_complete", 20)
    owner = scan_owner(request)
    with connect() as db:
        row = scan_row(db, assessment_id, request, owner, lock=True)
        if row["result"] is not None:
            return scan_state(row)
        if row["revision"] != payload.revision:
            raise HTTPException(409, "assessment_changed")
        state = scan_state(row)
        if not state["questions"] or any(not q["answered"] for q in state["questions"]):
            raise HTTPException(422, "assessment_incomplete")
        snapshot = evaluate(row["intake"], row["answers"])
        updated = db.execute("""
            UPDATE scan_assessments SET completed_at=now(), result=%s, fingerprint=%s, revision=revision+1
            WHERE id=%s RETURNING *
        """, (Jsonb(snapshot["result"]), snapshot["model"], assessment_id)).fetchone()
        return scan_state(updated)


@app.post("/api/v1/scan/{assessment_id}/claim")
def claim_scan(assessment_id: UUID, request: Request, account: Account):
    key = request.cookies.get(guest_cookie)
    if not key:
        raise HTTPException(404, "assessment_not_found")
    with connect() as db:
        row = db.execute("""
            UPDATE scan_assessments SET account_id=%s, guest_hash=NULL
            WHERE id=%s AND guest_hash=%s AND created_at>now() - interval '7 days'
            RETURNING id
        """, (account["id"], assessment_id, digest(key))).fetchone()
        if not row:
            raise HTTPException(404, "assessment_not_found")
        audit(db, "scan_claimed", account["id"])
    return {"claimed": True}


@app.get("/api/v1/scan/{assessment_id}/report.pdf")
def download_scan_report(assessment_id: UUID, request: Request):
    rate_limit(request, "scan_report", 12)
    owner = scan_owner(request)
    with connect() as db:
        row = scan_row(db, assessment_id, request, owner)
    if row["result"] is None:
        raise HTTPException(409, "assessment_incomplete")
    return Response(
        scan_report(row),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="lignox-scan-{assessment_id}.pdf"'},
    )


@app.post("/api/v1/scan/{assessment_id}/report/email", status_code=202)
def email_scan_report(assessment_id: UUID, request: Request, account: Account):
    rate_limit(request, "report_email", 5, account["email"])
    with connect() as db:
        row = scan_row(db, assessment_id, request, account["id"])
        if row["account_id"] != account["id"]:
            raise HTTPException(409, "claim_required")
        if row["result"] is None:
            raise HTTPException(409, "assessment_incomplete")
        if not mail.configured():
            raise HTTPException(503, "mail_unavailable")
        mail.enqueue_report(db, account["id"], assessment_id)
    return {"accepted": True}


@app.get("/api/v1/auth/mail")
def mail_status(account: Account):
    with connect() as db:
        return db.execute("""
            SELECT kind,assessment_id,state,created_at FROM mail_jobs
            WHERE account_id=%s ORDER BY created_at DESC LIMIT 25
        """, (account["id"],)).fetchall()


@app.get("/api/v1/scan/{assessment_id}/management-report")
def management_report(assessment_id: UUID, request: Request):
    rate_limit(request, "scan_report_data", 30)
    owner = scan_owner(request)
    with connect() as db:
        row = scan_row(db, assessment_id, request, owner)
    if row["result"] is None:
        raise HTTPException(409, "assessment_incomplete")
    return build_scan_readout(row)


app.include_router(build_commerce_router(current_account, audit, digest, rate_limit))
app.include_router(build_deep_router(current_account, audit, rate_limit))
app.include_router(build_consulting_router(current_account, audit, rate_limit))
app.include_router(build_control_router(current_account, audit))
app.include_router(build_team_router(current_account, audit, digest, rate_limit))
app.include_router(build_insights_router(current_account, audit, rate_limit))
app.include_router(build_bank_router(current_account, audit))
app.include_router(build_briefing_router(current_account, audit, rate_limit))
app.include_router(build_profile_router(current_account, audit, rate_limit, hasher, cookie_name, secure))
app.include_router(build_privacy_router(current_account, audit, rate_limit, hasher))
