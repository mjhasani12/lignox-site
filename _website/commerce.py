from io import BytesIO
import secrets
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field, StrictInt, StringConstraints
from starlette.concurrency import run_in_threadpool

from db import connect
import mail

MAX_UPLOAD = 5 * 1024 * 1024
MAX_PIXELS = 12_000_000
PUBLIC_ORDER = """
    id,scan_id,rial,instructions,status,receipt_at,review_note,
    reviewed_at,activation_expires,activated_at,created_at
"""


class Tariff(BaseModel):
    rial: Annotated[StrictInt, Field(ge=1, le=1_000_000_000_000)]
    instructions: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)]


class OrderRequest(BaseModel):
    scan_id: UUID
    rial: Annotated[StrictInt, Field(ge=1, le=1_000_000_000_000)]


class Review(BaseModel):
    decision: Literal["approve", "reject"]
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""


class Activation(BaseModel):
    code: Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9_-]{32}$")]


def clean_receipt(payload):
    try:
        with Image.open(BytesIO(payload), formats=("PNG", "JPEG")) as img:
            if img.width * img.height > MAX_PIXELS or getattr(img, "n_frames", 1) != 1:
                raise HTTPException(422, "invalid_receipt")
            image = ImageOps.exif_transpose(img).convert("RGB")
            out = BytesIO()
            image.save(out, format="JPEG", quality=88, optimize=True)
            data = out.getvalue()
            if len(data) > MAX_UPLOAD:
                raise HTTPException(413, "receipt_too_large")
            return data
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError):
        raise HTTPException(422, "invalid_receipt") from None


def build_router(current_account, audit, digest, rate_limit):
    router = APIRouter(prefix="/api/v1", tags=["Deep orders"])
    Account = Annotated[dict, Depends(current_account)]

    def require_admin(account):
        if account["role"] != "super_admin":
            raise HTTPException(403, "admin_required")

    def get_tariff(db):
        result = db.execute("SELECT rial,instructions,updated_at FROM deep_tariff").fetchone()
        if not result:
            raise HTTPException(503, "deep_tariff_unavailable")
        return result

    @router.get("/deep/tariff")
    def tariff(account: Account):
        with connect() as db:
            return get_tariff(db)

    @router.put("/admin/deep/tariff")
    def set_tariff(payload: Tariff, account: Account):
        require_admin(account)
        with connect() as db:
            db.execute("""
                INSERT INTO deep_tariff (rial,instructions) VALUES (%s,%s)
                ON CONFLICT (singleton) DO UPDATE SET rial=EXCLUDED.rial,
                    instructions=EXCLUDED.instructions,updated_at=now()
            """, (payload.rial, payload.instructions))
            audit(db, "deep_tariff_updated", account["id"])
            return get_tariff(db)

    @router.post("/deep/orders", status_code=201)
    def create_order(payload: OrderRequest, account: Account, request: Request):
        rate_limit(request, "order_create", 10, account["email"])
        with connect() as db:
            if not db.execute("""
                SELECT 1 FROM scan_assessments WHERE id=%s AND account_id=%s
                AND completed_at IS NOT NULL
            """, (payload.scan_id, account["id"])).fetchone():
                raise HTTPException(404, "completed_scan_not_found")
            previous = db.execute(f"""
                SELECT {PUBLIC_ORDER} FROM deep_orders WHERE account_id=%s AND scan_id=%s
            """, (account["id"], payload.scan_id)).fetchone()
            if previous:
                return previous
            offer = get_tariff(db)
            if payload.rial != offer["rial"]:
                raise HTTPException(409, "tariff_changed")
            order = db.execute(f"""
                INSERT INTO deep_orders (account_id,scan_id,rial,instructions) VALUES (%s,%s,%s,%s)
                ON CONFLICT (account_id,scan_id) DO NOTHING RETURNING {PUBLIC_ORDER}
            """, (account["id"], payload.scan_id, offer["rial"], offer["instructions"])).fetchone()
            if order:
                audit(db, "deep_order_created", account["id"])
                return order
            return db.execute(f"""
                SELECT {PUBLIC_ORDER} FROM deep_orders WHERE account_id=%s AND scan_id=%s
            """, (account["id"], payload.scan_id)).fetchone()

    @router.get("/deep/orders")
    def list_orders(account: Account):
        with connect() as db:
            return db.execute(f"""
                SELECT {PUBLIC_ORDER} FROM deep_orders
                WHERE account_id=%s ORDER BY created_at DESC LIMIT 50
            """, (account["id"],)).fetchall()

    @router.put("/deep/orders/{order_id}/receipt")
    async def put_receipt(order_id: UUID, account: Account, request: Request):
        await run_in_threadpool(rate_limit, request, "receipt_upload", 10, account["email"])
        if request.headers.get("content-type") not in {"image/jpeg", "image/png"}:
            raise HTTPException(415, "unsupported_receipt_type")
        payload = bytearray()
        async for part in request.stream():
            if len(payload) + len(part) > MAX_UPLOAD:
                raise HTTPException(413, "receipt_too_large")
            payload.extend(part)

        def save():
            with connect() as db:
                row = db.execute("""
                    SELECT status FROM deep_orders WHERE id=%s AND account_id=%s FOR UPDATE
                """, (order_id, account["id"])).fetchone()
                if not row:
                    raise HTTPException(404, "order_not_found")
                if row["status"] not in {"awaiting_receipt", "rejected"}:
                    raise HTTPException(409, "receipt_state_conflict")
                receipt = clean_receipt(payload)
                audit(db, "deep_receipt_uploaded", account["id"])
                return db.execute(f"""
                    UPDATE deep_orders SET receipt=%s,receipt_at=now(),status='review',
                        reviewed_at=NULL,reviewed_by=NULL,review_note=NULL
                    WHERE id=%s RETURNING {PUBLIC_ORDER}
                """, (receipt, order_id)).fetchone()

        return await run_in_threadpool(save)

    @router.get("/admin/deep/orders")
    def review_queue(account: Account):
        require_admin(account)
        with connect() as db:
            return db.execute("""
                SELECT id,scan_id,account_id,rial,status,receipt_at,reviewed_at,activation_expires
                FROM deep_orders WHERE status IN ('review','approved')
                ORDER BY receipt_at ASC LIMIT 100
            """).fetchall()

    @router.get("/admin/deep/orders/{order_id}/receipt")
    def read_receipt(order_id: UUID, account: Account):
        require_admin(account)
        with connect() as db:
            row = db.execute("""
                SELECT receipt FROM deep_orders WHERE id=%s AND receipt IS NOT NULL
            """, (order_id,)).fetchone()
            if not row:
                raise HTTPException(404, "receipt_not_found")
            audit(db, "deep_receipt_viewed", account["id"])
        return Response(row["receipt"], media_type="image/jpeg",
                        headers={"Content-Disposition": 'attachment; filename="receipt.jpg"'})

    @router.post("/admin/deep/orders/{order_id}/review")
    def review(order_id: UUID, payload: Review, account: Account):
        require_admin(account)
        with connect() as db:
            status = "approved" if payload.decision == "approve" else "rejected"
            decision = db.execute("""
                UPDATE deep_orders SET status=%s,review_note=%s,reviewed_by=%s,reviewed_at=now()
                WHERE id=%s AND status='review' RETURNING id
            """, (status, payload.note, account["id"], order_id)).fetchone()
            if not decision:
                raise HTTPException(409, "review_state_conflict")
            audit(db, "deep_order_" + status, account["id"])
        return {"status": status}

    @router.post("/admin/deep/orders/{order_id}/activation")
    def issue_activation(order_id: UUID, account: Account):
        require_admin(account)
        code = secrets.token_urlsafe(24)
        with connect() as db:
            row = db.execute("""
                UPDATE deep_orders SET activation_hash=%s,activation_expires=now()+interval '7 days'
                WHERE id=%s AND status='approved' RETURNING account_id,activation_expires
            """, (digest(code), order_id)).fetchone()
            if not row:
                raise HTTPException(409, "activation_state_conflict")
            queued = mail.configured()
            if queued:
                mail.enqueue_activation(db, row["account_id"], order_id, code)
            audit(db, "deep_activation_issued", account["id"])
        return {"code": code, "expiresAt": row["activation_expires"], "emailQueued": queued}

    @router.post("/deep/orders/{order_id}/activate")
    def redeem_activation(order_id: UUID, payload: Activation, account: Account, request: Request):
        rate_limit(request, "order_activate", 10, account["email"])
        with connect() as db:
            order = db.execute("""
                UPDATE deep_orders SET status='activated',activated_at=now(),
                    activation_hash=NULL,activation_expires=NULL
                WHERE id=%s AND account_id=%s AND status='approved'
                  AND activation_hash=%s AND activation_expires>now() RETURNING id
            """, (order_id, account["id"], digest(payload.code))).fetchone()
            if not order:
                raise HTTPException(409, "invalid_activation")
            audit(db, "deep_activation_redeemed", account["id"])
        return {"activated": True}

    return router
