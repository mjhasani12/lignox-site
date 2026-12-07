from datetime import datetime, timezone
import os

from db import connect, migrate
from test_consulting import create_client
from test_insights import synthetic_scan


def test_published_deep_bank_does_not_change_open_assessment():
    assert os.environ["WEBSITE_ENV"] == "test"
    migrate()
    with create_client("customer") as owner, create_client("super_admin") as admin:
        user = owner.get("/api/v1/auth/me").json()

        def deep_order():
            scan = synthetic_scan(owner, "sample", datetime.now(timezone.utc))
            with connect() as db:
                row = db.execute("""
                    INSERT INTO deep_orders (account_id,scan_id,rial,instructions,status)
                    VALUES (%s,%s,1,'synthetic','activated') RETURNING id
                """, (user["id"], scan)).fetchone()
            return f"/api/v1/deep/orders/{row['id']}/assessment"

        old_path = deep_order()
        old = owner.post(old_path)
        assert old.status_code == 201
        bank = "/api/v1/admin/deep-bank"
        assert owner.get(bank).status_code == 403
        baseline = admin.get(bank).json()
        question = old.json()["questions"][0]
        changed = "Synthetic rewritten prompt for the first Deep question"
        config = {"rationale": "Improve synthetic wording with validated fixture.",
                  "expected_revision": baseline["revision"],
                  "changes": {question["id"]: {"text": changed, "help": None, "weight": 2}}}
        assert admin.post(bank + "/revisions", json=config).status_code == 201
        assert admin.post(bank + "/revisions", json=config).status_code == 409
        assert owner.get(old_path).json()["questions"][0]["text"] == question["text"]
        new_path = deep_order()
        newer = owner.post(new_path)
        assert newer.status_code == 201, newer.text
        assert newer.json()["questions"][0]["text"] == changed
        assert owner.get(new_path).json()["questions"][0]["text"] == changed
