# LignoX 360 Scan — scoring model (LX360-SCAN 0.1.0)

**Status: proposed model, requires validation and calibration.** Shown to users as «ارزیابی اولیه مبتنی بر دیدگاه پاسخ‌دهنده — مدل پیشنهادی و نیازمند اعتبارسنجی». Scores are computed only by the deterministic rules in `assets/v2/360/engine.js`; no LLM touches scores.

## Question bank (v1.0.0)
20 domains (Strategy … Risk & Sustainability). Scan = 2 core questions per domain (40) + 7 conditional follow-ups; 60 Deep starter questions (3/domain) are stored for LignoX 360 Deep but not shown. Every question has the §14 fields (id, version, category, subcategory, text, answerType, options/scale, weight, scoring, reverseScoring, industry/role/size applicability, conditionalLogic, evidenceRequirement, related symptoms/risks/KPIs/solutions, criticality, followUpQuestions) plus `dimension` (define/measure/execute/improve) used for the heatmap and maturity.

Conditional logic: production & maintenance questions skipped for service/trade organisations; inventory skipped for service; STC-02 (cross-unit coordination) skipped for 1–9 staff; ERP-01..03 only if the org already has an ERP; PRO-03/04 and INV-03/04 follow-ups appear when the triggering answers are ≤2.

## Normalisation
- Likert 1–5: `((a−1)/4)×100`; reverse items (LEA-01, BPM-02, ERP-03): `100 − normalised`.
- On-time-delivery band question SAL-02: bands scored 0/25/50/75/100.
- «نمی‌دانم» (don't know): excluded from the score (never treated as 0), counted against confidence.
- «نامرتبط» (N/A): removed from numerator **and** denominator, no confidence penalty.

## Domain score
Weighted mean of valid answers. If valid weight < 50 % of applicable weight → «اطلاعات ناکافی» (no number). Bands: <20 بحرانی, <40 ضعیف, <60 نیازمند بهبود, <80 مناسب, ≥80 بالغ.

## Independent indices
| Index | Definition |
|---|---|
| OHI health | mean of domains with status ok (needs ≥ min(10, half of applicable domains)) |
| OMI maturity | weighted mean of define/measure/improve-dimension answers → 5 levels (واکنشی … بهینه‌شده و هوشمند) |
| DMI digital | weighted ITS/DAT/SAL/INV/AIA/RND/BPM/ERP items |
| ERI ERP readiness | weighted LEA-02, BPM-01, DAT-02, CUL-01, ITS-02, STR-02, STC-01, HRM-01, ITS-01; **critical blockers** (LEA-02, BPM-01 or DAT-02 ≤25) cap ERI at 39 |
| ENI ERP necessity | 0.45×complexity (employees, branches, units, production type, monthly orders from intake) + 0.55×pain (100−score of integration/information items) |
| ARI AI readiness | weighted AIA-01/02, DAT-02/01, ITS-01, CUL-01, LEA-02 |
| LFI LignoX fit | weighted coverage of need areas by registry capabilities (Available=1, Beta/Partial=0.5, others=0) |
| EGI perception gap | only for multi-respondent assessments → shown as not available in Scan |
| DCI confidence | completeness % − contradictions×8 (max 32) − straight-lining 15 − missing intake 10 |
An index with <3 valid items or <50 % valid ratio shows «اطلاعات ناکافی». Indices never feed into each other (OHI ≠ LFI; ENI ≠ ERI).

## Findings
Domains <50 → finding; domains ≥50 that contain a **critical** answer (high-criticality item ≤25) still produce a finding ("high averages must not hide critical issues"). Each finding: title, description, severity, evidence (the user's answers), missing info (dk answers), probable root causes **labelled as hypotheses**, confidence, solutions (typed management/structure/process/training/infrastructure/data/software/automation/ai), KPIs, validation steps.

## ERP decision engine (brand-independent)
INSUFFICIENT (DCI<40 or ENI missing) → existing ERP: KEEP_ERP / ERP_FIX_FIRST (replacement is never the default) → ENI<25 NOT_NEEDED, <35 SIMPLE_TOOLS → readiness <40 or blocker: PREPARE_FIRST → ENI<60: SPECIALIZED (problems concentrated in ≤2 domains, low integration pain) else MODULAR → ERI<55 MODULAR → AGENTIC (ERI≥65, DMI≥60, ARI≥65) → ERP_BI (DMI≥50 and data domain <60) → INTEGRATED. Each result lists why, evidence, alternatives, missing info and next step.

## LignoX fit engine
Need areas come from weak domains (<60) and from the user's declared critical needs (weight 1.5). Planned / In Development / Unverified / Unsupported = 0 coverage. Any **critical need with zero coverage blocks a full recommendation** → COMPLEMENT (coverage ≥50) or NO_FIT. Service/trade orgs or no software need → NO_FIT (LFI not applicable). Otherwise PREPARE (not ready) / REVIEW (≥75, furniture, ERI≥55, management avg ≥50) / PHASED (≥60) / LIMITED (≥35) / NO_FIT. The output always recommends checking other ERP vendors.

## Internal opportunity scores (never shown to respondents; not mixed into diagnostic indices)
COS = 0.25·avg severity + 0.2·breadth + 0.15·maturity gap + 0.25·management need + 0.1·change readiness + 0.05·consent. SOS from ENI, LFI, ERI, severity; dampened when fit is PREPARE / NO_FIT / KEEP_ERP. Lead class: Hybrid (both ≥55) / Software / ERP Readiness / Consulting / Future Opportunity / Not Suitable / Insufficient Information. Only sent to a backend inside the payload when the user gives contact consent.

## Known calibration needs
All weights/thresholds are expert judgement, not statistically calibrated. Next steps: pilot with ~20–30 organisations, compare with consultant assessments, adjust thresholds, publish v0.2.

The management report's evidence and procurement gates are documented in DIAGNOSTIC_RULES.md. They do not recalculate the baseline numerical model.
