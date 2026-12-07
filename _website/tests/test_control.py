import os
import secrets

from db import migrate
from test_consulting import create_client


def test_content_publication_and_account_revocation():
    assert os.environ["WEBSITE_ENV"] == "test"
    migrate()
    with create_client("customer") as owner, create_client("super_admin") as admin:
        root = "/api/v1"
        slug = "test-" + secrets.token_hex(4)
        endpoint = root + "/admin/content/" + slug
        public = root + "/content/" + slug
        data = {"title": "Synthetic article", "body": "<script>literal text</script>",
                "kind": "article", "state": "draft", "revision": 0}
        assert owner.put(endpoint, json=data).status_code == 403
        assert admin.put(endpoint, json=data).json()["revision"] == 1
        assert owner.get(public).status_code == 404
        assert admin.put(endpoint, json=data).status_code == 409
        data.update(revision=1, state="published")
        assert admin.put(endpoint, json=data).json()["revision"] == 2
        assert owner.get(public).json()["body"] == data["body"]
        data.update(revision=2, state="draft")
        assert admin.put(endpoint, json=data).status_code == 200
        assert owner.get(public).status_code == 404
        identity = owner.get(root + "/auth/me").json()
        assert owner.get(root + "/admin/overview").status_code == 403
        assert admin.get(root + "/admin/overview").status_code == 200
        url = root + "/admin/accounts/" + identity["id"] + "/state"
        assert admin.put(url, json={"suspended": True}).status_code == 200
        assert owner.get(root + "/auth/me").status_code == 401
        assert admin.put(url, json={"suspended": False}).status_code == 200
        assert owner.get(root + "/auth/me").status_code == 401
