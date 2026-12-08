# Test report — v2 P0 (2026-12-06)

## Automated
- `node --test _tests/360/*.test.js` → **18/18 pass** (normalisation & reverse scoring, «نمی‌دانم» lowers confidence not score, «نامرتبط» excluded, conditional skips, «اطلاعات ناکافی», Planned/Unverified never counted as coverage, JSON schema/§14 fields, all JS parses, 10 validation scenarios, phone/email validation).
- `python3 _tools/linkcheck.py` → **37 HTML pages, 3,283 internal href/src refs, 0 broken** (including anchors).
- Headless Chromium smoke of all 36 routes: **0 JS errors, 0 failed/4xx requests.**

## §45 validation scenarios (engine output)
- S1 : ERP=NOT_NEEDED FIT=NO_FIT ENI=22 ERI=75 LFI=null DCI=100 lead=Not Suitable SOS=7 COS=16
- S2 : ERP=PREPARE_FIRST FIT=PREPARE ENI=71 ERI=39 LFI=76 DCI=100 lead=Consulting Lead SOS=41 COS=57
- S3 : ERP=KEEP_ERP FIT=PREPARE ENI=48 ERI=39 LFI=100 DCI=100 lead=Future Opportunity SOS=40 COS=49
- S4 : ERP=MODULAR FIT=COMPLEMENT ENI=53 ERI=73 LFI=70 DCI=92 lead=Software Lead SOS=66 COS=41
- S5 : ERP=INTEGRATED FIT=REVIEW ENI=66 ERI=78 LFI=100 DCI=100 lead=Software Lead SOS=81 COS=42
- S6 : ERP=PREPARE_FIRST FIT=NO_FIT ENI=49 ERI=39 LFI=null DCI=100 lead=Consulting Lead SOS=10 COS=69
- S7 : ERP=INTEGRATED FIT=PHASED ENI=70 ERI=58 LFI=76 DCI=100 lead=Hybrid Lead SOS=70 COS=61
- S8 : ERP=INSUFFICIENT FIT=INSUFFICIENT ENI=47 ERI=null LFI=null DCI=4 lead=Insufficient Information SOS=8 COS=41 contradictions=4
- S9 : payload without contact fields; notifyFounder=false; not_configured when no endpoint
- S10 : failed→queued in storage; results/PDF available; retry→sent; queue cleared

Expected vs actual: S1 ERP not necessary ✔ · S2 possible ERP need + preparation + consulting (production & process) ✔ · S3 fix management, keep ERP ✔ · S4 critical missing capability (accounting) → COMPLEMENT, no full recommendation ✔ · S5 verified-capability match → REVIEW ✔ · S6 Consulting Lead ✔ · S7 Hybrid Lead ✔ · S8 low confidence (4) + contradictions + further review ✔ · S9 no contact data/internal scores in payload, nothing pretended sent ✔ · S10 failed send queued, PDF available, retry succeeds ✔.

## End-to-end UI (Playwright, desktop 1440 & mobile 390)
Intake validation → 44 questions answered through the real UI (incl. one «نمی‌دانم»), back button keeps answer, page reload mid-quiz resumes from localStorage, results with all 11 ECharts charts rendered (radar, heatmap, gap, maturity, ERP necessity×readiness, confidence, Pareto, impact×urgency, solution distribution, technology alternatives, LignoX fit), lead form without endpoint shows honest "not sent" message, report page renders and prints to a 23-page A4 PDF (header/footer, page X of Y, confidentiality line, report ID, model version, QR).
No horizontal overflow on any tested page at 1440 or 390 (scripted check), screenshots reviewed manually.

## Fixed during QA
Chart syntax error; ECharts RTL label clipping (charts now render in an LTR box); Persian digits in generated text; middle-dot glyph after Persian digits; checkbox sizing in intake; PDF cover overflow; legacy blue-on-blue button text in light sections; misplaced try-box on home; mega-menu label spacing.

## Not tested / limitations
Real Safari iOS, Firefox, Edge and physical Android devices (only Chromium emulation). Email/DB/admin flows (no backend). Print output from browsers other than Chromium (Firefox ignores @page margin boxes → no running header/footer there).

---

# Test report

- Node 24.18.0, existing baseline: 18 passed.
- Link check: 37 pages and 3283 references, zero broken.
- Real disposable PostgreSQL 16 plus FastAPI TestClient: migration replay, unverified login rejection, secure cookie flags, origin policy, password-reset concurrency, session revocation, cross-tenant access denial, admin MFA replay rejection and throttling. SMTP delivery was replaced with a controlled test boundary.
- Git recovery: restored mirror refs match the baseline clone and full fsck succeeded.

P1 Scan adapter: 8/8 existing assessment fixtures return the same customer-facing scoring output through the server-side Node entry point. The adapter returns a SHA-256 fingerprint of the engine and source data.

The real PostgreSQL integration test now also walks a complete service-organization guest Scan. It exercises early completion denial, revision conflicts, inaccessible guest data, server scoring, one-time claim and owner retrieval.

Docker Compose built the Python/Node image, ran database migrations, served the Scan page (HTTP 200) and reached ready health on port 18160. A synthetic guest assessment was completed over HTTP.

Development PostgreSQL pg_dump and pg_restore smoke passed against an isolated restore database.

PostgreSQL integration test verifies a real PDF response, 409 before completion, 404 across identities and after guest claim, and no-store headers. A synthetic Persian report rendered as one A4 page and was inspected with Poppler.

Outbox integration exercises encrypted identity messages, duplicate active report requests, controlled SMTP failure, retry, PDF attachment and isolation for job/report access.

12 PostgreSQL/decision tests and all 26 JavaScript regression/parity tests passed. A five-page synthetic report was rendered with Poppler and inspected. Each page had extractable text.

Report chart adapter tests verify real binding and absence of insufficient-data charts. PostgreSQL integration exercises cross-account order/receipt denial, upload rejection, receipt normalization, review/rejection/reupload, activation rotation and single use.

Disposable PostgreSQL integration completed a real Deep run after manual order activation and verified owner-only report access. 12 Python tests passed, including this scenario, plus 10 Node parity/chart tests. The 18-page synthetic Deep PDF was rendered and reviewed.

PostgreSQL consulting integration test passed for consent, unauthorized denial, eligible admin queue, state transitions, scheduling and withdrawal.

Two targeted PostgreSQL tests passed for consulting plus CMS draft isolation, publication, optimistic revision, admin privilege and session revocation.

Targeted PostgreSQL team test passed for outsider denial, email binding, invite replay, eligible contributions, cohort results and after-close revocation.

Targeted PostgreSQL test passed for consent, cohort min-size, admin-only release, quarter lock, revocation and compatible personal history.

Full integration run through market: 16 Python tests passed. An additional bank draft-pinning integration test passed. HTTPS Staging smoke checked CA-validated health, scan UI, chart assets, OpenAPI, Deep UI and Admin UI. Staging and Development counts confirmed distinct databases.

Targeted activation outbox and narrative provider-boundary tests passed. SMTP/provider transport was controlled for test.

Full Python run: 20 passed including authenticated backup round-trip/tamper detection. A real AES-GCM Staging dump restored eleven migrations into a separate temporary database. The revised five-page synthetic Scan PDF with radar, decision matrix and timeline was rendered and reviewed.

Upgraded dependency resolution yielded no known vulnerabilities in pip-audit. The refreshed suite passed 21 Python tests plus 28 JavaScript tests and the link check. HTTPS Staging served the public home and 360 alongside the API; .env and Python source paths returned 404. Migration count was thirteen.

Seven new synthetic industry routing scenarios and the original Scan parity checks passed. Targeted PostgreSQL test passed for erasure authorization, withdrawal, ownership transfer and permanent synthetic-account removal.

## Scope-freeze acceptance

- Chromium reached the new Scan as a guest, completed 43 mixed-production answers, obtained a real PDF, and rendered five charts. A 390 px viewport no longer had horizontal overflow after the layout fix.
- HTTPS Staging purchase smoke verified customer login, encrypted admin MFA, synthetic checkout, receipt upload and privileged download, anonymous access denial, manual approval and rejection of activation reuse. The activated customer completed 61 Deep answers and downloaded a private PDF.
- PostgreSQL encrypted Staging recovery matched the source: 14 migrations, three completed synthetic Scans, one completed synthetic Deep.
- CA-validated smoke confirmed local TLS and distinct databases. API used website_runtime without schema CREATE or migration-table UPDATE.
- STARTTLS transport was exercised against the loopback SMTP test mailbox. External SMTP delivery is pending.

Freeze regression rerun: 36 JavaScript tests and 23 Python tests passed. Link check found zero broken references across 37 pages and 3283 references. Python dependency audit reported no known vulnerabilities after the upgrades.

## Scan 0.2.0 and Deep diagnostic QA

- The final local regression run passed 42 JavaScript and 23 Python tests. The static check found zero broken references across 37 pages and 3,437 references. The Python suite reported the existing Starlette TestClient deprecation warning.
- Synthetic cases cover complete answers, missing answers, Unknown and N/A, contradictory evidence, the ERP readiness blocker, and different organization sizes. Deep cases verify question-level evidence, grouped findings, dependency ordering, versioned baseline, and readout of rewritten bank items.
- The HTTPS local Staging browser smoke preserved a completed 0.1.0 report, completed a new conditional Scan, activated a synthetic Deep order, and verified the signed-in reports, private PDF downloads, and public Scan online and print views.
- Four labeled synthetic PDFs were rendered and reviewed. Scan pages were 5 and 6. Deep pages were 12 and 17. The smaller organization produced three findings and the larger organization produced ten. Local display widths were checked at 390 px.

## 360 v0.2.1 release freeze

- Final disposable PostgreSQL regression run passed 43 JavaScript and 23 Python tests. The static check found zero broken references across 37 pages and 3,437 references. The only test warning was the existing Starlette TestClient deprecation.
- Matched Scan and Deep inputs across four size bands verified stable readiness and action timing, scale-appropriate owner proposals, the existing effect of organizational complexity on ERP necessity, four radar groups and valid dependency graph edges.
- Local HTTPS Staging browser smoke verified historical Scan preservation, new Scan and Deep, paid entitlement and PDF downloads, and public Scan report and print views.
- Four labeled synthetic PDFs were rendered and reviewed. Scan Small 6 pages, Scan Large 7 pages, Deep Small 12 pages and Deep Large 19 pages.
- Production Compose was resolved using synthetic settings. Caddy validated without network access. A separate local Production-shaped database/API bootstrap used website_runtime and restored all 14 migrations from an authenticated encrypted backup. No public ingress, DNS change or external mail delivery was exercised in this rehearsal.

## Final website design release candidate

- The final public and account preview pass captured 159 screenshots at 390, 850 and 1440 widths with no recorded JavaScript, horizontal overflow or YouTube footer failures in the scripted checks. At the two smaller sizes, admin routes were checked without an admin session; authenticated admin captures were taken at desktop size.
- Local HTTPS verified full-range media delivery by Range response, user-requested playback, a default black theme, the new navigation, assessment preview and Agent Playground. The separate end-to-end account test verified Scan creation, Deep activation, authenticated readouts and both protected PDF downloads.
- 43 Node and 23 Python tests passed. The static check found zero broken references. Release samples re-rendered from frozen 0.2.1 data are available locally.
- External Staging, SMTP, public DNS and the licensed industrial screen-capture batch are pending. See MEDIA_RELEASE.md and INDUSTRIAL_ASSET_SANDBOX.md.
