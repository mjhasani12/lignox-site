import os

import main
from db import connect, migrate
from test_consulting import create_client


def test_erasure_request_approval_and_ownership_transfer():
    assert os.environ["WEBSITE_ENV"] == "test"
    migrate()
    with create_client("customer") as owner, create_client("customer") as member,          create_client("super_admin") as admin:
        user = owner.get("/api/v1/auth/me").json()
        invited = member.get("/api/v1/auth/me").json()
        password = "Synthetic-erasure-test-only"
        with connect() as db:
            db.execute("UPDATE accounts SET password_hash=%s WHERE id=%s",
                       (main.hasher.hash(password), user["id"]))
        organizations = "/api/v1/organizations"
        org = owner.post(organizations, json={"name":"Synthetic transfer"}).json()["id"]
        path = organizations + "/" + org
        token = owner.post(path + "/invitations", json={"email": invited["email"]}).json()
        assert member.post(organizations + "/invitations/accept", json=token).status_code == 200
        root = "/api/v1/auth/erasure"
        queue = "/api/v1/admin/erasure"
        assert owner.post(root, json={"password": password, "confirm": "WRONG"}).status_code == 422
        assert owner.post(root, json={"password": password, "confirm": "ERASE"}).status_code == 202
        assert member.get(queue).status_code == 403
        identifier = admin.get(queue).json()[0]["id"]
        endpoint = queue + "/" + identifier + "/approve"
        assert admin.post(endpoint, json={"confirm": "ERASE"}).status_code == 409
        assert owner.post(root + "/withdraw").status_code == 200
        assert admin.post(endpoint, json={"confirm": "ERASE"}).status_code == 404
        assert owner.post(path + "/transfer-owner", json={"member_id": invited["id"]}).status_code == 200
        assert owner.post(root, json={"password": password, "confirm": "ERASE"}).status_code == 202
        identifier = admin.get(queue).json()[0]["id"]
        assert admin.post(queue + "/" + identifier + "/approve",
                          json={"confirm": "ERASE"}).status_code == 200
        assert owner.get("/api/v1/auth/me").status_code == 401
        assert member.get(path).json()["role"] == "owner"
        assert admin.get(queue).json() == []
