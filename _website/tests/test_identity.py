import os
from concurrent.futures import ThreadPoolExecutor

import pyotp
from fastapi.testclient import TestClient

import main
from db import connect, migrate

ORIGIN = main.origin
PASSWORD = "synthetic-password-for-local-test"


def client():
    return TestClient(main.app, base_url=ORIGIN, headers={"Origin": ORIGIN})


def test_accounts_and_tenant_boundaries(monkeypatch):
    assert os.environ["WEBSITE_ENV"] == "test"
    migrate()
    migrate()
    links = {}
    monkeypatch.setenv("WEBSITE_SMTP_HOST", "test.invalid")
    monkeypatch.setenv("WEBSITE_SMTP_FROM", "mailer@example.com")
    monkeypatch.setattr(main, "send_link",
                        lambda email, purpose, token: links.update({(email, purpose): token}))

    def register(user, email):
        assert user.post("/api/v1/auth/register", json={"email": email}).status_code == 202
        credentials = {"email": email, "password": PASSWORD}
        assert user.post("/api/v1/auth/login", json=credentials).status_code == 401
        token = links[email, "verify"]
        response = user.post("/api/v1/auth/verify", json={"token": token, "password": PASSWORD})
        assert response.status_code == 200
        assert user.post("/api/v1/auth/verify",
                         json={"token": token, "password": PASSWORD}).status_code == 400
        response = user.post("/api/v1/auth/login", json=credentials)
        assert response.status_code == 200
        assert "HttpOnly" in response.headers["set-cookie"]
        assert "Secure" in response.headers["set-cookie"]
        return credentials

    with client() as alice, client() as bob:
        assert alice.get("/api/v1/health").status_code == 200
        assert alice.get("/account/").status_code == 200
        assert alice.get("/api/v1/organizations").status_code == 401
        credentials = register(alice, "alice@example.com")
        register(bob, "bob@example.com")
        denied = alice.post("/api/v1/organizations", headers={"Origin": "https://example.net"},
                            json={"name": "Cross origin"})
        assert denied.status_code == 403
        created = alice.post("/api/v1/organizations", json={"name": "سازمان آزمایشی"})
        assert created.status_code == 201
        org_id = created.json()["id"]
        assert alice.get(f"/api/v1/organizations/{org_id}").status_code == 200
        assert bob.get(f"/api/v1/organizations/{org_id}").status_code == 404
        assert bob.get("/api/v1/organizations").json() == []
        assert alice.get("/api/v1/admin/access").status_code == 403

        assert alice.post("/api/v1/auth/password/request",
                          json={"email": credentials["email"]}).status_code == 202
        reset_token = links[credentials["email"], "reset"]
        reset_body = {"token": reset_token, "password": PASSWORD + "-new"}

        def reset():
            with client() as guest:
                return guest.post("/api/v1/auth/password/reset", json=reset_body).status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            assert sorted(pool.map(lambda _: reset(), range(2))) == [200, 400]
        assert alice.get("/api/v1/auth/me").status_code == 401
        assert alice.post("/api/v1/auth/login", json=credentials).status_code == 401

    secret = pyotp.random_base32()
    with connect() as db:
        db.execute("""
            INSERT INTO accounts (email,password_hash,verified_at,role,mfa_secret)
            VALUES (%s,%s,now(),'super_admin',%s)
        """, ("admin@example.com", main.hasher.hash(PASSWORD), secret))
    with client() as admin:
        credentials = {"email": "admin@example.com", "password": PASSWORD}
        assert admin.post("/api/v1/auth/login", json=credentials).status_code == 401
        credentials["otp"] = pyotp.TOTP(secret).now()
        assert admin.post("/api/v1/auth/login", json=credentials).status_code == 200
        assert admin.get("/api/v1/admin/access").status_code == 200
        assert admin.post("/api/v1/auth/login", json=credentials).status_code == 401
        assert admin.post("/api/v1/auth/logout?all_devices=true").status_code == 204
        assert admin.get("/api/v1/auth/me").status_code == 401
        for _ in range(7):
            admin.post("/api/v1/auth/login", json=credentials)
        assert admin.post("/api/v1/auth/login", json=credentials).status_code == 429
