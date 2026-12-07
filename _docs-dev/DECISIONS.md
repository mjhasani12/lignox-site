# Decisions

- Preserve main public HTML and existing V3 and Hark preview. V3 contributes responsive chrome, staging base-path handling, Scan/report views and a demo Admin. Preserve as design references. Its print path is browser-side and lacks operational backend. Do not merge the V3 removal of the existing AR experience as part of engineering.
- FastAPI plus psycopg and numbered transaction-wrapped SQL. One schema is small enough to maintain without introducing a second ORM representation.
- Signup verification sets the password at token redemption. Sessions and identity tokens are random and stored as hashes. Admin uses CLI-enrolled TOTP with replay prevention.
- Compose uses an independent PostgreSQL service, a one-shot migration and a loopback API port. Source under _website stays outside the existing Jekyll site.

Use the existing JS engine and shared JSON without copying scoring rules. The server adapter excludes internal lead classification from its public result-shaped output.

Serve the API-connected starter Scan alongside the existing public Scan. Store finalized results transactionally and reject draft recalculation against a changed scoring fingerprint.

Use ReportLab and the existing Vazirmatn font for A4 Scan reports. The renderer consumes a stored result and performs no scoring or network IO.

Use a leased PostgreSQL outbox with bounded retry and a stable Message-ID. SMTP is at-least-once if a worker fails between sending and marking the job; duplicates remain possible.

Maintain backward-compatible stored scoring. Add a versioned semantic decision projection shared by the PDF and online UI. Independent path gating avoids interpreting product coverage as ERP necessity.

Use order state as initial entitlement with one activation per owned completed Scan. Record rial price and payment instructions at checkout. Keep receipt bytes in private DB storage with size/type bounds.

Reuse the 60 Deep starter questions and valid Scan evidence. Keep specialized score and reference Scan ERP/fit answers separate until a combined Deep model is calibrated.

A consultation request is the initial tracked opportunity. Withdrawal atomically disables further contact and removes it from the admin follow-up queue.

Render operator-managed CMS text literally to avoid HTML injection. Stale writes return 409. Operational counts do not disclose individual assessment details.

Email-bound invites are manually shared, have a seven-day expiry, and are one-use. No personal report is shared. Suppress the whole closed round following revocation to avoid before/after differences.

A market release deduplicates by account, industry and fingerprint, uses a five-account threshold, and cannot be reissued after withdrawal. Activation counts additionally require both outcome groups to meet the threshold.

Admin bank releases edit bounded fields only and cannot mutate existing drafts or stored results. Local Staging uses internal TLS with the API available only through the ingress container.

Encrypt queued activation codes and expire unsent rotated codes. Narrative response is review-only and can reference existing findings; it is never a scoring input.

Vector chart renderers are presentation-only. Use authenticated encrypted database backups with a separate key; restore only to a newly created website_restore_ database.

Staging public content is rendered from a closed Git export whitelist. Operators should provision independent MFA encryption keys and keep the resolved application dependencies within verified versions.

Add explicit mixed, outsourced and distribution routes without changing the historical Scan bank. Assign no unsupported ENI complexity value to newly routed variants. Erasure of financially sensitive records stays gated by retention review.

Final freeze scope is operational Staging for design work. Preserve production and move incomplete or noncritical items into BACKLOG.md.
