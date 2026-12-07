import os

import main
from db import connect, migrate
from test_consulting import create_client


def test_owner_profile_and_password_change_revoke_session():
    assert os.environ["WEBSITE_ENV"] == "test"
    migrate()
    with create_client("customer") as owner, create_client("customer") as outsider:
        root = "/api/v1"
        organization = owner.post(root + "/organizations", json={"name":"Synthetic profile"}).json()
        path = root + "/organizations/" + organization["id"] + "/profile"
        request = {"revision": 0, "profile": {"employees": 34, "location": "Synthetic location"}}
        assert outsider.put(path, json=request).status_code == 404
        assert owner.get(path).json()["profile"] == {}
        assert owner.put(path, json=request).json()["revision"] == 1
        assert owner.put(path, json=request).status_code == 409
        assert owner.get(path).json()["profile"]["employees"] == 34
        password = "Synthetic-current-password"
        user = owner.get(root + "/auth/me").json()
        with connect() as db:
            db.execute("UPDATE accounts SET password_hash=%s WHERE id=%s",
                       (main.hasher.hash(password), user["id"]))
        endpoint = root + "/auth/password/change"
        credentials = {"current_password": "wrong-synthetic-password", "new_password": password + "-new"}
        assert owner.post(endpoint, json=credentials).status_code == 401
        credentials["current_password"] = password
        assert owner.post(endpoint, json=credentials).status_code == 204
        assert owner.get(root + "/auth/me").status_code == 401
        login = {"email": user["email"], "password": password + "-new"}
        assert owner.post(root + "/auth/login", json=login).status_code == 200
