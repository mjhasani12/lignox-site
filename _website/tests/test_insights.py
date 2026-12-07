from contextlib import ExitStack
from datetime import datetime, timezone
import os

from psycopg.types.json import Jsonb

from db import connect, migrate
from test_consulting import create_client


def synthetic_scan(person, fingerprint, completed):
    account = person.get("/api/v1/auth/me").json()
    with connect() as db:
        return str(db.execute("""
            INSERT INTO scan_assessments (account_id,intake,fingerprint,result,completed_at)
            VALUES (%s,%s,%s,%s,%s) RETURNING id
        """, (account["id"], Jsonb({"industry": "furniture", "productionType": "mto"}),
              fingerprint, Jsonb({"indices": {"OHI": {"value": 54}, "ERI": {"value": 42},
                                                "ENI": {"value": 35}}}), completed)).fetchone()["id"])


def test_historical_and_market_cohort_consent():
    assert os.environ["WEBSITE_ENV"] == "test"
    migrate()
    with ExitStack() as stack:
        admin = stack.enter_context(create_client("super_admin"))
        owners = [stack.enter_context(create_client("customer")) for _ in range(5)]
        owner = owners[0]
        started = datetime(2025, 1, 15, tzinfo=timezone.utc)
        path = "/api/v1/admin/market-releases"
        assert owner.get(path).status_code == 403
        assert admin.post(path, json={"quarter": "2025-01-01"}).status_code == 422
        assessments = [synthetic_scan(member, "same-model", started) for member in owners]
        for member, scan in zip(owners, assessments, strict=True):
            endpoint = f"/api/v1/scan/{scan}/market-consent"
            assert member.get(endpoint).json() == {"allowed": False}
            assert member.put(endpoint, json={"allow": True}).status_code == 200
        release = admin.post(path, json={"quarter": "2025-01-01"})
        assert release.status_code == 201, release.text
        assert release.json()["groups"][0]["medianReadiness"] == 42
        assert release.json()["groups"][0]["deepActivations"] is None
        assert admin.post(path, json={"quarter": "2025-01-01"}).status_code == 409
        assert owner.put(f"/api/v1/scan/{assessments[0]}/market-consent",
                         json={"allow": False}).status_code == 200
        assert admin.get(path).json() == []
        org_id = owner.post("/api/v1/organizations", json={"name": "Synthetic history"}).json()["id"]
        history = f"/api/v1/organizations/{org_id}/scan-history"
        assert owners[1].get(history).status_code == 404
        for scan in [assessments[0], synthetic_scan(owner, "other-model", started),
                     synthetic_scan(owner, "same-model", started)]:
            link = owner.put(f"/api/v1/scan/{scan}/organization", json={"organization_id": org_id})
            assert link.status_code == 200
        releases = owner.get(history).json()["series"]
        assert len(releases) == 1
        assert len(releases[0]["points"]) == 2
