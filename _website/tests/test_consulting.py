from datetime import datetime, timedelta, timezone
import os
import secrets

from fastapi.testclient import TestClient

import main
from db import connect, migrate


def create_client(role):
    token = secrets.token_urlsafe(32)
    email = f"synthetic-{secrets.token_hex(4)}@example.com"
    with connect() as db:
        row = db.execute("""
            INSERT INTO accounts (email,password_hash,verified_at,role,mfa_secret)
            VALUES (%s,%s,now(),%s,%s) RETURNING id
        """, (email, main.dummy_hash, role, "synthetic" if role == "super_admin" else None)).fetchone()
        db.execute("INSERT INTO sessions VALUES (%s,%s,now()+interval '1 hour')",
                   (main.digest(token), row["id"]))
    return TestClient(main.app, base_url=main.origin,
                      headers={"Origin": main.origin}, cookies={main.cookie_name: token})


def test_consulting_consent_and_revocation():
    assert os.environ["WEBSITE_ENV"] == "test"
    migrate()
    with create_client("customer") as owner, create_client("customer") as stranger,          create_client("super_admin") as admin:
        base = "/api/v1/consulting/requests"
        review = "/api/v1/admin/consulting/requests"
        body = {"topic": "erp", "note": "Synthetic consulting request", "allow_contact": False}
        assert owner.post(base, json=body).status_code == 422
        assert admin.get(review).json() == []
        body["allow_contact"] = True
        item = owner.post(base, json=body)
        assert item.status_code == 201
        key = item.json()["id"]
        assert stranger.get(base).json() == []
        assert stranger.post(base + "/" + key + "/withdraw").status_code == 404
        assert stranger.get(review).status_code == 403
        assert admin.get(review).json()[0]["id"] == key
        path = review + "/" + key + "/status"
        time = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        assert admin.post(path, json={"state": "scheduled", "scheduled_at": time}).status_code == 409
        assert admin.post(path, json={"state": "contacted"}).status_code == 200
        assert admin.post(path, json={"state": "scheduled", "scheduled_at": time}).status_code == 200
        assert owner.get(base).json()[0]["status"] == "scheduled"
        assert owner.post(base + "/" + key + "/withdraw").status_code == 200
        assert admin.get(review).json() == []
        assert admin.post(path, json={"state": "closed"}).status_code == 404
        assert owner.get(base).json()[0]["scheduled_at"] is None
