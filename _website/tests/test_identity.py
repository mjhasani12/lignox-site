import os
from concurrent.futures import ThreadPoolExecutor

import pyotp
from cryptography.fernet import Fernet
from smtplib import SMTPException
from fastapi.testclient import TestClient

import main
import mail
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
    key = Fernet.generate_key()
    monkeypatch.setenv("WEBSITE_MAIL_KEYS", key.decode())
    delivered = []

    def capture(message):
        delivered.append(message)
        body = message.get_body(preferencelist=("plain",)).get_content().strip()
        if "#" in body:
            purpose, token = body.split("#", 1)[1].split("=", 1)
            links[message["To"], purpose] = token

    monkeypatch.setattr(mail, "deliver", capture)

    def register(user, email):
        assert user.post("/api/v1/auth/register", json={"email": email}).status_code == 202
        credentials = {"email": email, "password": PASSWORD}
        assert user.post("/api/v1/auth/login", json=credentials).status_code == 401
        assert mail.process_one()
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

        with client() as guest:
            base = "/api/v1/scan"
            assert guest.get(base + "/intake").status_code == 200
            started = guest.post(base, json={"intake": {
                "industry": "furniture", "employees": "1-9",
                "productionType": "service", "software": "excel", "role": "owner",
            }})
            assert started.status_code == 201, started.text
            state = started.json()
            path = base + "/" + state["id"]
            assert state["guest"]
            assert not any(q["category"] in {"production", "maintenance"}
                           for q in state["questions"])
            assert bob.get(path).status_code == 404
            assert bob.get(path + "/report.pdf").status_code == 404
            assert guest.get(path + "/report.pdf").status_code == 409
            assert guest.post(path + "/complete", json={"revision": 0}).status_code == 422
            while pending := next((q for q in state["questions"] if not q["answered"]), None):
                choice = 3 if pending["answerType"] == "likert5" else 0
                body = {"revision": state["revision"], "question": pending["id"], "value": choice}
                saved = guest.put(path + "/answer", json=body)
                assert saved.status_code == 200, saved.text
                assert guest.put(path + "/answer", json=body).status_code == 409
                state = saved.json()
            finished = guest.post(path + "/complete", json={"revision": state["revision"]})
            assert finished.status_code == 200
            assert finished.json()["result"]["erp"]["code"]
            assert "internal" not in finished.json()["result"]
            report = guest.get(path + "/report.pdf")
            assert report.headers["content-type"] == "application/pdf"
            assert report.headers["cache-control"] == "no-store"
            assert report.content.startswith(b"%PDF-")
            alice.cookies.set(main.guest_cookie, guest.cookies.get(main.guest_cookie))
            assert alice.post(path + "/claim").status_code == 200
            assert guest.get(path).status_code == 404
            assert guest.get(path + "/report.pdf").status_code == 404
            assert alice.post(path + "/claim").status_code == 404
            alice.cookies.delete(main.guest_cookie)
            assert alice.get(path).json()["guest"] is False
            assert bob.post(path + "/report/email").status_code == 404
            assert alice.post(path + "/report/email").status_code == 202
            assert alice.post(path + "/report/email").status_code == 202
            with monkeypatch.context() as broken:
                def temporary_failure(message):
                    raise SMTPException("synthetic transport failure")

                broken.setattr(mail, "deliver", temporary_failure)
                assert mail.process_one()
            assert alice.get(path + "/report.pdf").status_code == 200
            with connect() as db:
                db.execute("UPDATE mail_jobs SET next_attempt_at=now() WHERE kind='scan_report'")
            assert mail.process_one()
            assert not mail.process_one()
            assert next(delivered[-1].iter_attachments()).get_payload(decode=True).startswith(b"%PDF-")
            assert alice.get("/api/v1/auth/mail").json()[0]["state"] == "sent"

        assert alice.post("/api/v1/auth/password/request",
                          json={"email": credentials["email"]}).status_code == 202
        assert mail.process_one()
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
