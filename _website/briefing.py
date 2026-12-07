"""Report explanation that leaves scoring and assessment snapshots untouched."""

import json
import os
from typing import Annotated
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request as OutboundRequest, build_opener
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field, StrictBool, StringConstraints, ValidationError

from db import connect
from diagnostics import build_scan_readout


class BriefingRequest(BaseModel):
    permit_provider: StrictBool = False


class ProposedText(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]
    evidence_ids: Annotated[list[str], Field(min_length=1, max_length=6)]


class ProviderOutput(BaseModel):
    observations: Annotated[list[ProposedText], Field(max_length=5)]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def local_brief(report):
    decision = report["executiveSummary"]["decision"]
    return {
        "source": "rules",
        "summary": decision["title"],
        "next": decision["next"],
        "observations": [
            {"title": item["title"], "severity": item["severity"],
             "evidence_ids": [question["q"] for question in item["evidence"]],
             "questions_to_validate": item["validation"]}
            for item in report["priorityFindings"][:5]
        ],
        "providerNotes": [],
    }


def provider_notes(endpoint, report):
    url = urlsplit(endpoint)
    if not url.hostname or url.username or url.password or url.fragment:
        raise ValueError("Invalid briefing provider URL")
    if url.scheme != "https" and not (
        url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1", "::1")
    ):
        raise ValueError("Briefing provider requires HTTPS")
    evidence = {item["id"] for item in report["priorityFindings"][:5]}
    payload = {
        "schema": "lignox-briefing-input-1",
        "language": "fa",
        "decisionCode": report["executiveSummary"]["decision"]["code"],
        "findings": [{"id": item["id"], "domain": item["domain"], "severity": item["severity"],
                      "critical": item["critical"]} for item in report["priorityFindings"][:5]],
    }
    if not evidence:
        return []
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if os.getenv("WEBSITE_NARRATIVE_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["WEBSITE_NARRATIVE_TOKEN"]
    request = OutboundRequest(endpoint, data=json.dumps(payload).encode(),
                              headers=headers, method="POST")
    with build_opener(NoRedirect()).open(request, timeout=5) as response:
        body = response.read(16_385)
    if len(body) > 16_384:
        raise ValueError("Briefing exceeds size limit")
    parsed = ProviderOutput.model_validate_json(body)
    return [proposal.model_dump() for proposal in parsed.observations
            if set(proposal.evidence_ids) <= evidence]


def build_router(current_account, audit, rate_limit):
    router = APIRouter(prefix="/api/v1", tags=["Assessment briefing"])
    Account = Annotated[dict, Depends(current_account)]

    @router.post("/scan/{assessment_id}/briefing")
    def briefing(assessment_id: UUID, payload: BriefingRequest, request: Request,
                 account: Account):
        rate_limit(request, "scan_briefing", 8, account["email"])
        with connect() as db:
            row = db.execute("""
                SELECT * FROM scan_assessments WHERE id=%s AND account_id=%s
                    AND completed_at IS NOT NULL
            """, (assessment_id, account["id"])).fetchone()
        if not row:
            raise HTTPException(404, "completed_scan_not_found")
        report = build_scan_readout(row)
        brief = local_brief(report)
        endpoint = os.getenv("WEBSITE_NARRATIVE_URL")
        if payload.permit_provider and endpoint:
            with connect() as db:
                audit(db, "briefing_provider_permitted", account["id"])
            try:
                brief["providerNotes"] = provider_notes(endpoint, report)
                brief["providerStatus"] = "review_required" if brief["providerNotes"] else "no_supported_note"
            except (URLError, OSError, ValueError, ValidationError):
                brief["providerStatus"] = "unavailable"
        elif payload.permit_provider:
            brief["providerStatus"] = "not_configured"
        return brief

    return router
