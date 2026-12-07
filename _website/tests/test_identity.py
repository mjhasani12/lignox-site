import os
from io import BytesIO
from PIL import Image
from concurrent.futures import ThreadPoolExecutor

import pyotp
from cryptography.fernet import Fernet
from smtplib import SMTPException
from fastapi.testclient import TestClient

import main
import mail
import mfa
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
    monkeypatch.setenv("WEBSITE_MFA_KEYS", Fernet.generate_key().decode())
    stored = mfa.store(secret)
    assert secret not in stored
    with connect() as db:
        db.execute("""
            INSERT INTO accounts (email,password_hash,verified_at,role,mfa_secret)
            VALUES (%s,%s,now(),'super_admin',%s)
        """, ("admin@example.com", main.hasher.hash(PASSWORD), stored))
    with client() as admin:
        credentials = {"email": "admin@example.com", "password": PASSWORD}
        assert admin.post("/api/v1/auth/login", json=credentials).status_code == 401
        credentials["otp"] = pyotp.TOTP(secret).now()
        assert admin.post("/api/v1/auth/login", json=credentials).status_code == 200
        assert admin.get("/api/v1/admin/access").status_code == 200

        with client() as buyer, client() as other:
            assert buyer.post("/api/v1/auth/login", json={
                "email": "alice@example.com", "password": PASSWORD + "-new",
            }).status_code == 200
            assert other.post("/api/v1/auth/login", json={
                "email": "bob@example.com", "password": PASSWORD,
            }).status_code == 200
            tariff = {"rial": 1000000, "instructions": "Synthetic payment reference"}
            assert buyer.put("/api/v1/admin/deep/tariff", json=tariff).status_code == 403
            assert admin.put("/api/v1/admin/deep/tariff", json=tariff).status_code == 200
            collection = "/api/v1/deep/orders"
            order_request = {"scan_id": state["id"], "rial": tariff["rial"]}
            assert other.post(collection, json=order_request).status_code == 404
            stale = dict(order_request, rial=1)
            assert buyer.post(collection, json=stale).status_code == 409
            ordered = buyer.post(collection, json=order_request)
            assert ordered.status_code == 201, ordered.text
            order = ordered.json()
            assert buyer.post(collection, json=order_request).json()["id"] == order["id"]
            receipt = collection + "/" + order["id"] + "/receipt"
            management = "/api/v1/admin/deep/orders/" + order["id"]
            png = BytesIO()
            Image.new("RGB", (18, 12)).save(png, format="PNG")
            content = {"content": png.getvalue(), "headers": {"Content-Type": "image/png"}}
            assert other.put(receipt, **content).status_code == 404
            assert buyer.put(receipt, content=b"bogus",
                             headers={"Content-Type": "image/png"}).status_code == 422
            assert buyer.put(receipt, **content).status_code == 200
            assert other.get(management + "/receipt").status_code == 403
            assert admin.get(management + "/receipt").headers["content-type"] == "image/jpeg"
            assert admin.post(management + "/review", json={"decision":"reject"}).status_code == 200
            assert buyer.put(receipt, **content).status_code == 200
            assert admin.post(management + "/review", json={"decision":"approve"}).status_code == 200
            assert admin.post(management + "/review", json={"decision":"approve"}).status_code == 409
            first = admin.post(management + "/activation").json()["code"]
            code = admin.post(management + "/activation").json()["code"]
            activate = collection + "/" + order["id"] + "/activate"
            assert buyer.post(activate, json={"code": first}).status_code == 409
            assert other.post(activate, json={"code": code}).status_code == 409
            deep = collection + "/" + order["id"] + "/assessment"
            assert buyer.post(deep).status_code == 404
            assert buyer.post(activate, json={"code": code}).status_code == 200
            assert other.post(deep).status_code == 404
            created_deep = buyer.post(deep)
            assert created_deep.status_code == 201, created_deep.text
            deep_state = created_deep.json()
            assert len(deep_state["questions"]) >= 45
            assert not any(q["domain"] == "production" for q in deep_state["questions"])
            assert buyer.get(deep + "/report.pdf").status_code == 409
            assert buyer.post(deep + "/complete", json={"revision": 0}).status_code == 422
            for index in range(len(deep_state["questions"])):
                match = next((q for q in deep_state["questions"] if not q["answered"]), None)
                if not match:
                    break
                saved = buyer.put(deep + "/answer", json={
                    "question": match["id"], "value": index % 5 + 1,
                    "revision": deep_state["revision"],
                })
                assert saved.status_code == 200, saved.text
                deep_state = saved.json()
            finish_deep = buyer.post(deep + "/complete", json={"revision": deep_state["revision"]})
            assert finish_deep.status_code == 200
            deep_result = finish_deep.json()["result"]
            assert deep_result["findings"]
            assert deep_result["scanBaseline"]["carriedEvidence"]
            assert buyer.get(deep + "/report.pdf").content.startswith(b"%PDF-")
            assert other.get(deep + "/report.pdf").status_code == 404
            assert buyer.post(activate, json={"code": code}).status_code == 409
        assert admin.post("/api/v1/auth/login", json=credentials).status_code == 401
        assert admin.post("/api/v1/auth/logout?all_devices=true").status_code == 204
        assert admin.get("/api/v1/auth/me").status_code == 401
        for _ in range(7):
            admin.post("/api/v1/auth/login", json=credentials)
        assert admin.post("/api/v1/auth/login", json=credentials).status_code == 429
