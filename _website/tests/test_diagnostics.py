from datetime import datetime, timezone
from uuid import uuid4

import pytest

from diagnostics import build_scan_readout, decision
from scoring import score


@pytest.mark.parametrize(("erp", "blockers", "critical", "expected"), [
    ("INSUFFICIENT", [], [], "gather_evidence"),
    ("INTEGRATED", [], [{"critical": True, "coverage": 0.5}], "critical_gap"),
    ("INTEGRATED", ["data"], [], "prepare_first"),
    ("NOT_NEEDED", [], [], "follow_erp_path"),
    ("KEEP_ERP", [], [], "follow_erp_path"),
    ("MODULAR", [], [], "compare_options"),
])
def test_decision_is_independent_of_high_product_fit(erp, blockers, critical, expected):
    result = {
        "erp": {"code": erp, "next": "review", "title": "summary"},
        "fit": {"code": "REVIEW", "coverage": 95, "needs": critical},
        "indices": {"ERI": {"blockers": blockers}},
    }
    assert decision(result)["code"] == expected


@pytest.mark.parametrize("production_type", ["mto", "mts", "trade", "service", "project"])
def test_missing_evidence_has_no_false_chart_values(production_type):
    intake = {"industry": "furniture", "productionType": production_type}
    output = score(intake, {})
    report = build_scan_readout({"result": output["result"], "intake": intake,
                                 "fingerprint": output["model"], "id": uuid4(),
                                 "display_number": 1,
                                 "completed_at": datetime.now(timezone.utc)})
    assert report["executiveSummary"]["decision"]["code"] == "gather_evidence"
    assert not report["lignoxCompatibility"]["qualifiedInstallationReview"]
    assert report["charts"]["erpMatrix"] == {"necessity": None, "readiness": None}
    assert all(item["value"] is None for item in report["charts"]["domainScores"])
    if production_type in {"service", "trade"}:
        assert not any(q["category"] in {"production", "maintenance"} for q in output["questions"])
