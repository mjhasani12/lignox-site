"""Dry-run-first cleanup of records already expired by website policies."""

import argparse
import json

from db import connect

EXPIRED = {
    "sessions": "expires_at <= now()",
    "identity_tokens": "expires_at <= now()",
    "request_limits": "expires_at <= now()",
    "organization_invites": "expires_at <= now()",
    "scan_assessments": "account_id IS NULL AND created_at <= now()-interval '7 days'",
}


def cleanup(apply=False):
    totals = {}
    with connect() as db:
        for table, condition in EXPIRED.items():
            if apply:
                totals[table] = db.execute(f"DELETE FROM {table} WHERE {condition}").rowcount
            else:
                totals[table] = db.execute(
                    f"SELECT count(*) AS count FROM {table} WHERE {condition}"
                ).fetchone()["count"]
    return totals


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Delete only already-expired records")
    print(json.dumps(cleanup(parser.parse_args().apply), indent=2))
