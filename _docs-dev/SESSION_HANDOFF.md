# Session handoff

The engineering branch is feature/lignox-website-engineering-v3 based on 6ccad44. Locate the latest validated commit with git log -1. Continue with the P1 server assessment adapter using the existing immutable JS engine and JSON data, then add persisted guest sessions, revision checks, tenant scope and one-time claims. Continue each available phase without an approval pause. SMTP and hosting configuration can proceed independently from local development.

The server scoring entry point is _website/scan.cjs; run node --test _website/tests/scan.test.cjs. Reuse its fingerprint and existing assets for server assessment persistence. The adapter presently runs as a standalone Node process.

Continue with report/consent and email delivery. The core Scan can be exercised at /account/scan.html. Add expired guest record cleanup, retained scoring artifacts for drafts, and confirm the public cutover only after regression testing with Hark.

The local Compose project is lignox-website-dev. The ignored .env selects port 18160 because 8000 was occupied.

The private Scan report renderer lives in _website/reports.py. Next implement a persistent email outbox, consumption retries and consent-bound actions.

The worker is python mail.py. Configure WEBSITE_MAIL_KEYS and SMTP together. Next implement catalog, order/receipt review and entitlement transitions.

Read DIAGNOSTIC_RULES.md, REPORT_DATA_CONTRACT.md, CHART_DATA_CONTRACT.md and REPORT_VALIDATION.md. Resume with Deep/order entitlement and named outstanding chart/scenario work. Existing one-page Scan sample is superseded.

Continue Deep after order activation. The admin receives the code on generation and currently uses an approved secure customer channel for delivery. Charts live in _website/ui/report-charts.js and must stay separate from scoring.

Deep now uses _website/deep.cjs and deep.py. Treat already scored results as frozen. Continue consent-bound consultation workflows, then organization invitations and remaining Admin services.

Consulting active consent is request-scoped. Do not infer analytics or marketing consent from consulting requests. Next implement accessible Admin content and organization invitations.

Control Center tools live in control.py and ui/operations.js. Next expand membership and collaboration; keep sales and marketing consent separate from service requests.

Team round aggregation lives in teams.py. Members retain their own individual reports. Only closed cohorts with compatible fingerprint/activity and sufficient count contribute numerical results.

Market data is not inferred from service consent and cannot be released twice for a quarter. Revocation withholds affected snapshots. Keep the scope of any future customer-facing benchmark separate.

Staging uses localhost:18443 with Caddy internal CA, separate environment and separate PostgreSQL. Retain prior scoring runtimes when deploying a new algorithm to an environment with live drafts. The bank publication itself preserves drafts created on the same runtime.

Briefings never change stored results. An external provider receives limited coded signals only after opt-in. The SMTP worker can now deliver current activation codes. Configure neither integration with real customer data in local environments.

The latest synthetic Scan PDF rendered as five pages. Backup check restored eleven pre-activation-mail Staging migrations. Refresh Staging after every subsequent migration.

Run python _website/run_tests.py for all regressions against disposable PostgreSQL. Rebuild local Staging from the latest commit after configuration changes. External preflight still requires hosting/SMTP and industrial validation evidence.

Do not treat synthetic routing success as field validation. Missing evidence and new activity types do not qualify for installation recommendation. Finish the HARK_HANDOFF.md package only after the remaining acceptance checks.

Freeze delivered. Do not start additional scope automatically. Use HARK_HANDOFF.md and BACKLOG.md after the next explicit instruction.

Current handoff uses lignox-360-v0.2.1. Use HARK_HANDOFF.md, PRODUCTION_RUNBOOK.md and GO_LIVE_CHECKLIST.md. The previous visual previews remain historical.
