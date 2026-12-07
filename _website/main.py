import hashlib
import hmac
import os
import secrets
import smtplib
import ssl
import time
from contextlib import asynccontextmanager
from email.message import EmailMessage
from pathlib import Path
from typing import Annotated
from uuid import UUID

import psycopg
import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, StringConstraints

from db import connect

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


def send_link(email, purpose, token):
    host = os.getenv("WEBSITE_SMTP_HOST")
    sender = os.getenv("WEBSITE_SMTP_FROM")
    if not host or not sender:
        raise HTTPException(503, "mail_unavailable")
    message = EmailMessage()
    message["From"] = sender
    message["To"] = email
    message["Subject"] = "LignoX account verification" if purpose == "verify" else "LignoX password reset"
    message.set_content(f"{origin}/account/#{purpose}={token}")
    try:
        with smtplib.SMTP(host, int(os.getenv("WEBSITE_SMTP_PORT", "587")), timeout=8) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            if os.getenv("WEBSITE_SMTP_USER"):
                smtp.login(os.environ["WEBSITE_SMTP_USER"], os.environ["WEBSITE_SMTP_PASSWORD"])
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException):
        raise HTTPException(503, "mail_unavailable") from None


def current_account(request: Request):
    token = request.cookies.get(cookie_name)
    if token:
        with connect() as db:
            row = db.execute("""
                SELECT a.id, a.email, a.role FROM sessions AS s JOIN accounts AS a
                    ON a.id=s.account_id
                WHERE s.token_hash=%s AND s.expires_at>now() AND a.verified_at IS NOT NULL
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
    if not os.getenv("WEBSITE_SMTP_HOST") or not os.getenv("WEBSITE_SMTP_FROM"):
        raise HTTPException(503, "mail_unavailable")
    verified = purpose == "reset"
    with connect() as db:
        account = db.execute("""
            SELECT id FROM accounts WHERE email=%s AND (verified_at IS NOT NULL)=%s
        """, (email, verified)).fetchone()
        if account:
            token = issue(db, account["id"], purpose)
    if account:
        try:
            send_link(email, purpose, token)
        except HTTPException:
            with connect() as db:
                audit(db, "identity_mail_failed", account["id"])
    return {"accepted": True}


@app.post("/api/v1/auth/verification/request", status_code=202)
def resend(payload: Address, request: Request):
    email = payload.email.lower()
    rate_limit(request, "verify_request", 4, email)
    return request_identity_link(email, "verify")


def consume_identity_token(db, token, purpose):
    token_hash = digest(token)
    row = db.execute("""
        SELECT a.id FROM accounts a JOIN identity_tokens t ON t.account_id=a.id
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
    generator = pyotp.TOTP(account["mfa_secret"])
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
            valid = account is not None and account["verified_at"] is not None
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


app.mount("/account", StaticFiles(directory=Path(__file__).with_name("ui"), html=True),
          name="account")
