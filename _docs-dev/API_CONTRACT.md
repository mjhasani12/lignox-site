# API v1

The service publishes its schema at /openapi.json. Writes require the configured Origin. Authentication uses an HttpOnly, SameSite=Lax session cookie with Secure on HTTPS.

- GET /api/v1/health verifies database schema access.
- POST /api/v1/auth/register and /verification/request accept email and return 202. POST /verify accepts token and new password.
- POST /api/v1/auth/login accepts email, password and optional admin otp. GET /me reads the current identity. POST /logout optionally takes all_devices=true.
- POST /api/v1/auth/password/request accepts email. POST /password/reset accepts token and new password and revokes existing sessions.
- GET and POST /api/v1/organizations list and create. GET /organizations/{id} requires membership. List pagination accepts limit and offset.
- GET /api/v1/admin/access requires verified admin login with TOTP.
- Error bodies use detail codes. Typical statuses are 400 for invalid/expired tokens, 401 for denied identity, 403 for wrong Origin or role, 404 for inaccessible organizations, 422 for invalid input, 429 for throttling and 503 when mail or DB configuration is unavailable.

## Scan
GET /api/v1/scan/intake supplies the versioned intake options. POST /api/v1/scan accepts {intake} and returns an assessment with id, questions, answers and revision. GET /api/v1/scan lists recent accessible assessments. GET /api/v1/scan/{id} loads one. PUT /{id}/answer accepts {revision,question,value} where value is a scale-specific integer, unknown or not_applicable. POST /{id}/complete requires the current revision and all applicable answers. Retry returns the stored result. POST /{id}/claim requires both the original guest cookie (valid for seven days) and an authenticated account. A revision conflict returns 409. An inaccessible record returns 404.

GET /api/v1/scan/{id}/report.pdf returns a private, no-store PDF attachment for a completed assessment. Authorization is identical to GET /scan/{id}. An unfinished assessment returns 409 and inaccessible assessments return 404.

POST /api/v1/scan/{id}/report/email queues the PDF for the verified owner after an explicit request. GET /api/v1/auth/mail lists that account's recent jobs with queued/sending/sent/failed/expired states.

Deep commerce includes /deep/tariff, /deep/orders, /deep/orders/{id}/receipt (raw PNG/JPEG), and /deep/orders/{id}/activate. MFA admin routes under /admin/deep manage tariff, review queue, receipt download, approve/reject and activation-code issuance. Codes are 32 URL-safe characters and returned once per issuance. Reissuing rotates the prior code. Only an activated order can qualify for Deep.

Deep assessment is available under /api/v1/deep/orders/{orderId}/assessment (POST start, GET resume). PUT /answer saves a revision-bound 1–5, unknown or not_applicable response. POST /complete finalizes once. GET /report.pdf returns a private attachment. Only the owner of the activated order can access the routes.

Consulting request routes require an authenticated customer and explicit request-scoped contact consent. Customer can list and withdraw. Admin queue lists only active consenting requests and supports contacted, scheduled and closed transitions.

Control routes include /admin/overview, /admin/accounts with paginated listing, /admin/accounts/{id}/state, and /admin/organizations. Manual CMS under /admin/content supports draft/published state with optimistic revision; /content and /content/{slug} expose published entries only.

Organization owners may issue email-bound single-use invitation codes and remove members. Organization rounds accept a member's completed post-start Scan only with explicit sharing permission. Aggregate output is withheld until close and uses cohorts with at least three comparable responses. Revocation after closure withholds the affected round.

Owners may link a Scan to their own organization history, which compares only same-fingerprint/activity cohorts with at least two records. Per-Scan market opt-in is separate from consulting. Admin market-release API creates one consent-filtered snapshot for a completed Gregorian quarter in Tehran time.

/admin/deep-bank exposes the current Deep catalog. /admin/deep-bank/revisions publishes validated Deep question text, help and bounded weights using expected_revision. In-progress assessments pin their published revision.

Deep activation issuance now returns emailQueued when SMTP is configured. POST /scan/{id}/briefing produces a rule-based preparation brief and optionally requests separately consented suggestions using only bounded, coded evidence.

Organization profile is member-readable, owner-editable with optimistic revision. POST /auth/password/change requires the current password and revokes sessions and outstanding reset tokens.

Customer account erasure requires reauthentication and explicit confirmation. Admin approval deletes only an eligible customer record after operational and ownership checks. Shared organization ownership transfers to an existing active member.
