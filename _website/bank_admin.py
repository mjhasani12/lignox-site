import json
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, StrictInt, StringConstraints

from db import connect

BANK = Path(__file__).resolve().parents[1] / "assets/v2/360/data/question-bank.v1.json"
CATALOG = {item["id"]: item for item in json.loads(BANK.read_text(encoding="utf-8-sig"))["questions"]
           if item["level"] == "deep"}


class QuestionPatch(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=16, max_length=500)]
    help: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None
    weight: Annotated[StrictInt, Field(ge=1, le=3)]


class Publish(BaseModel):
    expected_revision: Annotated[StrictInt, Field(ge=0)]
    changes: Annotated[dict[str, QuestionPatch], Field(min_length=1, max_length=20)]
    rationale: Annotated[str, StringConstraints(strip_whitespace=True, min_length=12, max_length=800)]


def latest_revision(db):
    return db.execute("""
        SELECT id,patches,published_at,rationale FROM deep_bank_revisions ORDER BY id DESC LIMIT 1
    """).fetchone()


def build_router(current_account, audit):
    router = APIRouter(prefix="/api/v1/admin/deep-bank", tags=["Deep bank"])
    Account = Annotated[dict, Depends(current_account)]

    def require_admin(account):
        if account["role"] != "super_admin":
            raise HTTPException(403, "admin_required")

    @router.get("")
    def list_questions(account: Account):
        require_admin(account)
        with connect() as db:
            prior = latest_revision(db)
        patches = prior["patches"] if prior else {}
        return {"revision": prior["id"] if prior else 0,
                "questions": [{**original, **patches.get(key, {})} for key, original in CATALOG.items()]}

    @router.get("/revisions")
    def revisions(account: Account):
        require_admin(account)
        with connect() as db:
            return db.execute("""
                SELECT id,published_at,rationale FROM deep_bank_revisions ORDER BY id DESC LIMIT 50
            """).fetchall()

    @router.post("/revisions", status_code=201)
    def publish(payload: Publish, account: Account):
        require_admin(account)
        if not payload.changes.keys() <= CATALOG.keys():
            raise HTTPException(422, "unknown_deep_question")
        with connect() as db:
            db.execute("SELECT pg_advisory_xact_lock(1163861033)")
            prior = latest_revision(db)
            if (prior["id"] if prior else 0) != payload.expected_revision:
                raise HTTPException(409, "bank_revision_conflict")
            patches = dict(prior["patches"]) if prior else {}
            patches.update({key: value.model_dump() for key, value in payload.changes.items()})
            published = db.execute("""
                INSERT INTO deep_bank_revisions (patches,rationale,published_by)
                VALUES (%s,%s,%s) RETURNING id,published_at
            """, (Jsonb(patches), payload.rationale, account["id"])).fetchone()
            audit(db, "deep_bank_published", account["id"])
        return published

    return router
