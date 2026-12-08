"""Interpret stored model output without recalculating the underlying scores."""

import json
from pathlib import Path

BANK = Path(__file__).resolve().parents[1] / "assets/v2/360/data/question-bank.v1.json"
INTAKE_LABELS = {
    key: dict(field["options"])
    for key, field in json.loads(BANK.read_text(encoding="utf-8-sig"))["intake"].items()
}

MODEL = json.loads(BANK.with_name("model-config.v1.json").read_text(encoding="utf-8-sig"))
WINDOWS = {0: (0, 7), 1: (0, 30), 2: (30, 90)}

INDUSTRY_PROFILES = json.loads(Path(__file__).with_name("industry-profiles.json").read_text(encoding="utf-8"))
INTAKE_LABELS["productionType"].update({key: value["label"] for key, value in INDUSTRY_PROFILES.items()})

ERP_REVIEW = {"MODULAR", "INTEGRATED", "ERP_BI", "AGENTIC"}

INDEX_DEFINITIONS = {
    "OHI": "میانگین امتیاز حوزه‌های دارای شواهد کافی",
    "OMI": "بلوغ وزنی تعریف، سنجش، اجرا و بهبود",
    "DMI": "بلوغ داده، فرایند و فناوری دیجیتال",
    "ARI": "آمادگی سازمان برای ارزیابی کاربردهای هوش مصنوعی",
    "ERI": "آمادگی استقرار ERP با در نظر گرفتن موانع",
    "ENI": "ضرورت بررسی ERP با توجه به پیچیدگی و مشکلات یکپارچگی",
    "EGI": "اختلاف دیدگاه پاسخ‌دهندگان",
    "LFI": "پوشش عملکردی نیازها با توجه به رجیستری قابلیت‌های لیگنوکس",
}


def decision(result):
    erp = result["erp"]
    fit = result["fit"]
    if erp["code"] in {"INSUFFICIENT", "CONDITIONAL"}:
        return {"code": "gather_evidence", "title": "پیش از تصمیم خرید، شواهد را تکمیل کنید.",
                "next": erp["next"]}
    if fit.get("uncoveredCritical") or any(
        need["critical"] and need["coverage"] < 1 for need in fit.get("needs", [])
    ):
        return {"code": "critical_gap", "title": "شکاف حیاتی را پیش از انتخاب محصول بررسی کنید.",
                "next": erp["next"]}
    if erp["code"] == "PREPARE_FIRST" or result["indices"]["ERI"].get("blockers"):
        return {"code": "prepare_first", "title": "پیش‌نیازهای استقرار را برطرف کنید.",
                "next": erp["next"]}
    if erp["code"] in ERP_REVIEW:
        return {"code": "compare_options", "title": "نیازمندی‌ها و گزینه‌های قابل آزمون را مقایسه کنید.",
                "next": erp["next"]}
    return {"code": "follow_erp_path", "title": erp["title"], "next": erp["next"]}


def build_scan_readout(row):
    result = row["result"]
    coverage = dict(result["confidence"])
    rows = result["rows"]
    coverage["counts"] = {
        status: sum(question["status"] == status for question in rows)
        for status in ("valid", "dk", "na", "missing")
    }
    indices = [
        {**metric, "definition": INDEX_DEFINITIONS.get(key)}
        for key, metric in result["indices"].items()
    ]
    domains = list(result["domains"].values())
    findings = sorted(result["findings"], key=lambda item: (
        not item["critical"], -item["severity"], item["id"]
    ))
    road = []
    for item in result["roadmap"]:
        window = item.get("window") or WINDOWS.get(item["horizonIndex"])
        if window:
            road.append({
                **item, "id": item.get("id") or f"A{len(road) + 1:02d}", "window": list(window),
                "successCriterion": "خط مبنا و هدف KPI با مسئول ثبت و نتیجه در پایان بازه با هدف مصوب مقایسه شود."
                if item.get("kpi") else "خروجی اقدام با مسئول بازبینی و تأیید شود.",
            })
    target = result["target"]
    maturity = result["maturity"]["value"]
    gap = None
    if row["intake"].get("targetLevel") and target["source"] == "user" and maturity is not None:
        gap = {"metric": "OMI", "actual": maturity, "target": target["score"],
               "remaining": max(0, target["score"] - maturity), "source": "declared_target"}
    fit = result["fit"]
    recommendation = decision(result)
    variant = row["intake"].get("productionType") in INDUSTRY_PROFILES
    qualified = (
        not variant and recommendation["code"] == "compare_options"
        and fit["code"] in {"REVIEW", "PHASED", "LIMITED"}
    )
    limitations = ["مدل قاعده‌محور پیشنهادی است و اعتبار علمی آن در میدان مستقل تأیید نشده است.",
                   *coverage["reasons"]]
    if variant:
        limitations.append("مسیر تخصصی فعالیت جدید است و سازگاری محصول باید جداگانه با شواهد عملی تأیید شود.")
    return {
        "schemaVersion": "scan-management-1",
        "metadata": {"assessmentId": str(row["id"]), "completedAt": row["completed_at"],
                     "modelVersion": result["modelVersion"], "fingerprint": row["fingerprint"]},
        "organizationProfile": row["intake"],
        "profileLabels": {key: INTAKE_LABELS[key].get(value, value)
                          for key, value in row["intake"].items()
                          if key in INTAKE_LABELS and isinstance(value, str)},
        "executiveSummary": {"health": result["indices"]["OHI"],
                             "maturity": result["maturity"], "decision": recommendation},
        "evidenceCoverage": coverage,
        "indices": indices,
        "domainScores": domains,
        "strengths": result["strengths"],
        "weaknesses": [item for item in domains if item["score"] is not None
                       and item["exact"] < MODEL["problemThreshold"]],
        "gapAnalysis": gap,
        "priorityFindings": findings,
        "criticalEvidence": result["criticalIssues"],
        "rootCauseHypotheses": [
            {"findingId": item["id"], "hypotheses": item["hypotheses"],
             "validation": item["validation"]}
            for item in findings
        ],
        "erpAssessment": result["erp"],
        "lignoxCompatibility": {
            **fit,
            "qualifiedInstallationReview": qualified,
            "displayTitle": fit["title"] if qualified else "نتیجه پوشش عملکردی نیازمند تفسیر در کنار تصمیم ERP است.",
            "interpretation": "پوشش عملکردی با ضرورت خرید و آمادگی استقرار مستقل است.",
        },
        "alternativeSolutions": result["alternatives"],
        "roadmap": road,
        "consultingOpportunities": result["consulting"],
        "charts": {
            "indices": [{"id": item["key"], "name": item["name"], "value": item["value"]}
                        for item in indices],
            "radarGroups": result.get("radarGroups", []),
            "domainScores": [{"id": item["id"], "name": item["name"], "value": item["score"],
                              "status": item["status"]} for item in domains],
            "erpMatrix": {"necessity": result["erp"]["necessity"],
                          "readiness": result["erp"]["readiness"] if result["erp"].get("status") not in {"conditional", "insufficient"} else None},
            "erpThresholds": {"necessity": [MODEL["erp"]["necessityLow"], MODEL["erp"]["necessityHigh"]],
                              "readiness": [MODEL["erp"]["readinessLow"], MODEL["erp"]["readinessGood"]]},
            "timeline": [{"id": item["id"], "name": item["title"], "window": item["window"]}
                         for item in road],
            "gap": gap,
        },
        "limitations": limitations,
    }
