from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, StrictInt, StringConstraints

from bank_admin import latest_revision
from db import connect
from reports import deep_report
from scoring import ScanUnavailable, score_deep


class Revision(BaseModel):
    revision: Annotated[StrictInt, Field(ge=0)]


class Answer(Revision):
    question: Annotated[str, StringConstraints(pattern=r"^[A-Z0-9-]{1,30}$")]
    value: Annotated[StrictInt, Field(ge=1, le=5)] | Literal["unknown", "not_applicable"]


def calculate(row):
    try:
        snapshot = score_deep(row["intake"], row.get("answers", {}), row["baseline"], row.get("patches"))
    except ScanUnavailable:
        raise HTTPException(503, "scoring_unavailable") from None
    if row.get("question_model") and row["question_model"] not in (snapshot["model"], *snapshot.get("previousModels", [])):
        raise HTTPException(409, "model_version_unavailable")
    return snapshot


def owned_order(db, order_id, account):
    order = db.execute("""
        SELECT s.intake,s.result AS baseline FROM deep_orders o
        JOIN scan_assessments s ON o.scan_id=s.id AND s.account_id=o.account_id
        WHERE o.id=%s AND o.account_id=%s AND o.status='activated'
    """, (order_id, account["id"])).fetchone()
    if not order:
        raise HTTPException(404, "activated_order_not_found")
    return order


def get_row(db, order_id, account, lock=False):
    order = owned_order(db, order_id, account)
    row = db.execute("""
        SELECT d.*,b.patches FROM deep_assessments d LEFT JOIN deep_bank_revisions b ON d.bank_revision=b.id WHERE d.order_id=%s
    """ + (" FOR UPDATE OF d" if lock else ""), (order_id,)).fetchone()
    if not row:
        raise HTTPException(404, "deep_assessment_not_found")
    return {**order, **row}


def view(row, snapshot=None):
    questions = []
    if not row["completed_at"]:
        questions = (snapshot or calculate(row))["questions"]
    return {
        "orderId": row["order_id"], "revision": row["revision"], "questions": questions,
        "answers": row["answers"], "result": row["result"], "completedAt": row["completed_at"],
    }


def build_router(current_account, audit, rate_limit):
    router = APIRouter(prefix="/api/v1/deep/orders", tags=["Deep assessment"])
    Account = Annotated[dict, Depends(current_account)]

    @router.post("/{order_id}/assessment", status_code=201)
    def start(order_id: UUID, request: Request, account: Account):
        rate_limit(request, "deep_start", 10, account["email"])
        with connect() as db:
            order = owned_order(db, order_id, account)
            existing = db.execute("SELECT d.*,b.patches FROM deep_assessments d LEFT JOIN deep_bank_revisions b ON d.bank_revision=b.id WHERE d.order_id=%s",
                                  (order_id,)).fetchone()
            if existing:
                return view({**order, **existing})
            revision = latest_revision(db)
            patches = revision["patches"] if revision else {}
            model = calculate({**order, "patches": patches})["model"]
            created = db.execute("""
                INSERT INTO deep_assessments (order_id,question_model,bank_revision) VALUES (%s,%s,%s)
                ON CONFLICT DO NOTHING RETURNING *
            """, (order_id, model, revision["id"] if revision else None)).fetchone()
            if not created:
                return view(get_row(db, order_id, account))
            audit(db, "deep_started", account["id"])
            return view({**order, **created, "patches": patches})

    @router.get("/{order_id}/assessment")
    def get(order_id: UUID, request: Request, account: Account):
        rate_limit(request, "deep_read", 30, account["email"])
        with connect() as db:
            row = get_row(db, order_id, account)
        return view(row)

    @router.put("/{order_id}/assessment/answer")
    def answer(order_id: UUID, payload: Answer, request: Request, account: Account):
        rate_limit(request, "deep_answer", 180, account["email"])
        with connect() as db:
            row = get_row(db, order_id, account, lock=True)
            if row["completed_at"] or row["revision"] != payload.revision:
                raise HTTPException(409, "assessment_changed")
            if payload.question not in {q["id"] for q in calculate(row)["questions"]}:
                raise HTTPException(422, "question_not_applicable")
            if isinstance(payload.value, int):
                stored = {"v": payload.value}
            else:
                stored = {"dk": True} if payload.value == "unknown" else {"na": True}
            row["answers"][payload.question] = stored
            snapshot = calculate(row)
            active = {q["id"] for q in snapshot["questions"]}
            row["answers"] = {key: value for key, value in row["answers"].items() if key in active}
            row["revision"] = db.execute("""
                UPDATE deep_assessments SET answers=%s,revision=revision+1
                WHERE order_id=%s RETURNING revision
            """, (Jsonb(row["answers"]), order_id)).fetchone()["revision"]
            return view(row, snapshot)

    @router.post("/{order_id}/assessment/complete")
    def complete(order_id: UUID, payload: Revision, request: Request, account: Account):
        rate_limit(request, "deep_complete", 20, account["email"])
        with connect() as db:
            row = get_row(db, order_id, account, lock=True)
            if row["completed_at"]:
                return view(row)
            if row["revision"] != payload.revision:
                raise HTTPException(409, "assessment_changed")
            snapshot = calculate(row)
            if not snapshot["questions"] or any(not q["answered"] for q in snapshot["questions"]):
                raise HTTPException(422, "assessment_incomplete")
            updated = db.execute("""
                UPDATE deep_assessments SET result=%s,question_model=%s,completed_at=now(),revision=revision+1
                WHERE order_id=%s RETURNING *
            """, (Jsonb(snapshot["result"]), snapshot["model"], order_id)).fetchone()
            audit(db, "deep_completed", account["id"])
        return view({**row, **updated})

    @router.get("/{order_id}/assessment/report.pdf")
    def download(order_id: UUID, request: Request, account: Account):
        rate_limit(request, "deep_pdf", 12, account["email"])
        with connect() as db:
            row = get_row(db, order_id, account)
        if not row["completed_at"]:
            raise HTTPException(409, "assessment_incomplete")
        return Response(deep_report(row), media_type="application/pdf",
                        headers={"Content-Disposition": f'attachment; filename="lignox-deep-{order_id}.pdf"'})

    return router
