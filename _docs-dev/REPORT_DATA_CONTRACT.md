# Scan management report v1

GET /api/v1/scan/{id}/management-report returns scan-management-1 for an authorized completed Scan. The online report and private server PDF use build_scan_readout(row) against immutable result JSON. Rendering never computes scores.

Sections: metadata (assessmentId, completedAt, modelVersion, fingerprint), organizationProfile (intake codes), profileLabels, executiveSummary (health, maturity, decision), evidenceCoverage (valid/dk/na/missing), indices, domainScores, strengths, priorityFindings, criticalEvidence, rootCauseHypotheses, erpAssessment, lignoxCompatibility, alternativeSolutions, roadmap, consultingOpportunities, charts and limitations. The legacy fit code and title describe model output only. Consumers display displayTitle in combination with the management decision and qualifiedInstallationReview.

The report PDF uses a DB-assigned display sequence plus Tehran Jalali date. The UUID remains the authorization and address key. The Deep schema and comparability metadata are pending.

The additive fields weaknesses, gapAnalysis and charts.timeline support Hark's renderers. gapAnalysis requires a recorded target and a valid OMI. Roadmap rows include stable per-report action ids, windows and a measurable review criterion. Owners must establish KPI baselines and targets before tracking.

deep-assessment-1 returns domainScores, evidence, findings, roadmap, scanBaseline and limitations. The baseline includes previously valid answers and frozen ERP/fit calculations. Deep scores and evidence remain distinct from that baseline.

Scan 0.2.0 and deep-assessment-2 extend the stored result with evidence reliability, conditional decisions and issue-linked actions. See [scoring reliability and Deep review](SCORING_RELIABILITY_360.md) for fields, thresholds and compatibility.
