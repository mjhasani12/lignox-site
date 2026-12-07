from contextlib import ExitStack
import os

from psycopg.types.json import Jsonb

from db import connect, migrate
from test_consulting import create_client


def test_team_aggregate_membership_and_withdrawal():
    assert os.environ["WEBSITE_ENV"] == "test"
    migrate()
    with ExitStack() as stack:
        owner, member, third, outside = [
            stack.enter_context(create_client("customer")) for _ in range(4)
        ]
        people = [owner, member, third]
        root = "/api/v1/organizations"
        created = owner.post(root, json={"name": "Synthetic team"})
        assert created.status_code == 201
        path = root + "/" + created.json()["id"]
        assert outside.get(path + "/rounds").status_code == 404
        for other in (member, third):
            email = other.get("/api/v1/auth/me").json()["email"]
            invite = owner.post(path + "/invitations", json={"email": email})
            assert invite.status_code == 201
            token = invite.json()
            assert outside.post(root + "/invitations/accept", json=token).status_code == 404
            assert other.post(root + "/invitations/accept", json=token).status_code == 200
            assert other.post(root + "/invitations/accept", json=token).status_code == 404
        assert member.get(path + "/members").status_code == 404
        session = owner.post(path + "/rounds", json={"title": "Synthetic team round"})
        assert session.status_code == 201
        round_path = path + "/rounds/" + session.json()["id"]
        assert owner.get(round_path + "/aggregate").json()["status"] == "collecting"
        for index, person in enumerate(people):
            identity = person.get("/api/v1/auth/me").json()["id"]
            metrics = {code: {"value": 20 + index * 10} for code in ("OHI", "OMI", "DMI", "ARI", "ERI", "ENI")}
            with connect() as db:
                scan = db.execute("""
                    INSERT INTO scan_assessments (account_id,intake,fingerprint,result,completed_at)
                    VALUES (%s,%s,'synthetic',%s,now()) RETURNING id
                """, (identity, Jsonb({"industry": "furniture", "productionType": "mto"}),
                      Jsonb({"indices": metrics}))).fetchone()
            payload = {"assessment_id": str(scan["id"]), "share_aggregate": True}
            assert outside.put(round_path + "/contribution", json=payload).status_code == 404
            assert person.put(round_path + "/contribution", json=payload).status_code == 200
        assert owner.post(round_path + "/close").status_code == 200
        result = member.get(round_path + "/aggregate").json()
        assert result["status"] == "available"
        assert result["cohorts"][0]["metrics"][0] == {
            "id": "OHI", "n": 3, "average": 30, "scoreSpread": 20
        }
        assert member.delete(round_path + "/contribution").status_code == 204
        assert third.get(round_path + "/aggregate").json()["status"] == "withheld_after_revocation"
        assert owner.get(round_path + "/aggregate").json()["cohorts"] == []
