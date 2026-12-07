from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from psycopg.types.json import Jsonb
from pydantic import BaseModel

from db import connect

CONSENT_VERSION = "aggregate-market-v1"
MARKET_MIN = 5


class OrganizationAssignment(BaseModel):
    organization_id: UUID


class Consent(BaseModel):
    allow: bool


class MarketWindow(BaseModel):
    quarter: date


def quarter_start(day):
    return day.replace(month=(day.month - 1) // 3 * 3 + 1, day=1)


def next_quarter(day):
    return date(day.year + (day.month == 10), (day.month + 2) % 12 + 1, 1)


def aggregate_market(rows):
    groups = {}
    for row in rows:
        key = row["industry"], row["fingerprint"]
        group = groups.setdefault(key, {})
        group[row["account_id"]] = row
    result = []
    for (industry, fingerprint), distinct in groups.items():
        cohort = list(distinct.values())
        if len(cohort) < MARKET_MIN:
            continue
        activations = sum(item["activated"] for item in cohort)
        result.append({
            "industry": industry, "fingerprint": fingerprint, "respondents": len(cohort),
            "deepActivations": (activations
                                if min(activations, len(cohort) - activations) >= MARKET_MIN else None),
            "medianReadiness": center(cohort, "ERI"),
            "medianNecessity": center(cohort, "ENI"),
        })
    return sorted(result, key=lambda group: (group["industry"] or "", group["fingerprint"]))


def center(rows, key):
    from statistics import median
    values = [row["scores"][key]["value"] for row in rows
              if row["scores"][key]["value"] is not None]
    return round(median(values)) if len(values) >= MARKET_MIN else None


def build_router(current_account, audit, rate_limit):
    router = APIRouter(prefix="/api/v1", tags=["History and market analytics"])
    Account = Annotated[dict, Depends(current_account)]

    def require_admin(account):
        if account["role"] != "super_admin":
            raise HTTPException(403, "admin_required")

    @router.put("/scan/{assessment_id}/organization")
    def assign(assessment_id: UUID, payload: OrganizationAssignment, account: Account):
        with connect() as db:
            if not db.execute("""
                SELECT 1 FROM memberships WHERE account_id=%s AND organization_id=%s FOR KEY SHARE
            """, (account["id"], payload.organization_id)).fetchone():
                raise HTTPException(404, "organization_not_found")
            row = db.execute("""
                UPDATE scan_assessments SET organization_id=%s WHERE id=%s AND account_id=%s
                    AND (organization_id IS NULL OR organization_id=%s)
                RETURNING organization_id
            """, (payload.organization_id, assessment_id, account["id"],
                  payload.organization_id)).fetchone()
            if not row:
                raise HTTPException(404, "assignable_scan_not_found")
            audit(db, "scan_organization_assigned", account["id"])
        return row

    @router.get("/organizations/{org_id}/scan-history")
    def history(org_id: UUID, account: Account, request: Request):
        rate_limit(request, "scan_history", 20, account["email"])
        with connect() as db:
            if not db.execute("""
                SELECT 1 FROM memberships WHERE account_id=%s AND organization_id=%s
            """, (account["id"], org_id)).fetchone():
                raise HTTPException(404, "organization_not_found")
            rows = db.execute("""
                SELECT id,completed_at,fingerprint,intake->>'industry' AS industry,
                    intake->>'productionType' AS activity,result->'indices' AS scores
                FROM scan_assessments WHERE account_id=%s AND organization_id=%s
                    AND completed_at IS NOT NULL ORDER BY completed_at DESC,id LIMIT 100
            """, (account["id"], org_id)).fetchall()
        cohorts = {}
        for row in reversed(rows):
            key = row["fingerprint"], row["industry"], row["activity"]
            item = cohorts.setdefault(key, {"fingerprint": key[0], "industry": key[1],
                                             "activity": key[2], "points": []})
            item["points"].append({
                "assessmentId": row["id"], "completedAt": row["completed_at"],
                "values": {code: entry["value"] for code, entry in row["scores"].items()}
            })
        return {"series": [item for item in cohorts.values() if len(item["points"]) >= 2]}

    @router.get("/scan/{assessment_id}/market-consent")
    def consent_status(assessment_id: UUID, account: Account):
        with connect() as db:
            row = db.execute("""
                SELECT c.granted_at IS NOT NULL AND c.withdrawn_at IS NULL AS allowed
                FROM scan_assessments s LEFT JOIN market_consents c ON c.scan_id=s.id
                WHERE s.id=%s AND s.account_id=%s
            """, (assessment_id, account["id"])).fetchone()
        if not row:
            raise HTTPException(404, "assessment_not_found")
        return {"allowed": row["allowed"]}

    @router.put("/scan/{assessment_id}/market-consent")
    def consent(assessment_id: UUID, payload: Consent, account: Account, request: Request):
        rate_limit(request, "market_consent", 20, account["email"])
        with connect() as db:
            row = db.execute("""
                SELECT (completed_at AT TIME ZONE 'Asia/Tehran')::date AS day
                FROM scan_assessments WHERE id=%s AND account_id=%s
                    AND completed_at IS NOT NULL FOR SHARE
            """, (assessment_id, account["id"])).fetchone()
            if not row:
                raise HTTPException(404, "completed_scan_not_found")
            db.execute("SELECT pg_advisory_xact_lock(1163861032)")
            if payload.allow:
                db.execute("""
                    INSERT INTO market_consents (scan_id,version) VALUES (%s,%s)
                    ON CONFLICT (scan_id) DO UPDATE SET withdrawn_at=NULL,granted_at=now(),
                        version=EXCLUDED.version
                """, (assessment_id, CONSENT_VERSION))
            else:
                removed = db.execute("""
                    UPDATE market_consents SET withdrawn_at=now()
                    WHERE scan_id=%s AND withdrawn_at IS NULL RETURNING scan_id
                """, (assessment_id,)).fetchone()
                if removed:
                    db.execute("""
                        UPDATE market_releases SET withheld_at=coalesce(withheld_at,now())
                        WHERE quarter=%s
                    """, (quarter_start(row["day"]),))
            audit(db, "market_consent_granted" if payload.allow else "market_consent_revoked",
                  account["id"])
        return {"allowed": payload.allow}

    @router.post("/admin/market-releases", status_code=201)
    def release(payload: MarketWindow, account: Account):
        require_admin(account)
        start = quarter_start(payload.quarter)
        end = next_quarter(start)
        with connect() as db:
            now = db.execute("SELECT (now() AT TIME ZONE 'Asia/Tehran')::date AS day").fetchone()["day"]
            if start != payload.quarter or end > now:
                raise HTTPException(422, "completed_quarter_required")
            db.execute("SELECT pg_advisory_xact_lock(1163861032)")
            used = db.execute("SELECT 1 FROM market_releases WHERE quarter=%s", (start,)).fetchone()
            if used:
                raise HTTPException(409, "market_release_exists")
            rows = db.execute("""
                SELECT DISTINCT ON (s.account_id,s.fingerprint,s.intake->>'industry')
                    s.account_id,s.intake->>'industry' AS industry,s.fingerprint,
                    s.result->'indices' AS scores,coalesce(o.status='activated',false) AS activated
                FROM scan_assessments s JOIN market_consents c ON s.id=c.scan_id
                    LEFT JOIN deep_orders o ON o.scan_id=s.id AND o.account_id=s.account_id
                WHERE c.withdrawn_at IS NULL AND (s.completed_at AT TIME ZONE 'Asia/Tehran')::date >= %s
                    AND (s.completed_at AT TIME ZONE 'Asia/Tehran')::date < %s
                ORDER BY s.account_id,s.fingerprint,s.intake->>'industry',s.completed_at DESC,s.id
            """, (start, end)).fetchall()
            groups = aggregate_market(rows)
            if not groups:
                raise HTTPException(422, "market_sample_insufficient")
            db.execute("INSERT INTO market_releases (quarter,groups) VALUES (%s,%s)",
                       (start, Jsonb(groups)))
            audit(db, "market_snapshot_created", account["id"])
        return {"quarter": start, "groups": groups}

    @router.get("/admin/market-releases")
    def releases(account: Account):
        require_admin(account)
        with connect() as db:
            return db.execute("""
                SELECT quarter,published_at,groups FROM market_releases
                WHERE withheld_at IS NULL ORDER BY quarter DESC LIMIT 20
            """).fetchall()

    return router
