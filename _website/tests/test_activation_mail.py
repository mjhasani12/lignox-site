from datetime import datetime, timezone
import os

from cryptography.fernet import Fernet

import mail
from db import connect, migrate
from test_consulting import create_client
from test_insights import synthetic_scan


def test_rotated_activation_mail_only_sends_current_code(monkeypatch):
    assert os.environ["WEBSITE_ENV"] == "test"
    migrate()
    monkeypatch.setenv("WEBSITE_SMTP_HOST", "test.invalid")
    monkeypatch.setenv("WEBSITE_SMTP_FROM", "mailer@example.com")
    monkeypatch.setenv("WEBSITE_MAIL_KEYS", Fernet.generate_key().decode())
    messages = []
    monkeypatch.setattr(mail, "deliver", messages.append)
    with create_client("customer") as buyer, create_client("super_admin") as admin:
        identity = buyer.get("/api/v1/auth/me").json()
        scan_id = synthetic_scan(buyer, "synthetic", datetime.now(timezone.utc))
        with connect() as db:
            order = db.execute("""
                INSERT INTO deep_orders (account_id,scan_id,rial,instructions,status)
                VALUES (%s,%s,1,'synthetic','approved') RETURNING id
            """, (identity["id"], scan_id)).fetchone()
        path = f"/api/v1/admin/deep/orders/{order['id']}/activation"
        previous = admin.post(path).json()
        current = admin.post(path).json()
        assert previous["emailQueued"] and current["emailQueued"]
        with connect() as db:
            jobs = db.execute("""
                SELECT state,encrypted_body FROM mail_jobs WHERE order_id=%s ORDER BY created_at,id
            """, (order["id"],)).fetchall()
        assert jobs[0]["state"] == "expired" and jobs[0]["encrypted_body"] is None
        assert jobs[1]["state"] == "queued" and current["code"].encode() not in jobs[1]["encrypted_body"]
        assert mail.process_one()
        assert messages[0]["To"] == identity["email"]
        assert current["code"] in messages[0].get_content()
        assert previous["code"] not in messages[0].get_content()
