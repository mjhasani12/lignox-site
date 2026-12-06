# Backend plan — leads, emails, founder notification, admin (NOT built yet)

GitHub Pages cannot run server code, store data, or send email. The frontend is ready: `window.LIGNOX_API_URL` (in `assets/v2/config.js`) switches the 360 lead form from "not configured" to `POST {API}/v1/leads` with header `Idempotency-Key: <assessmentId>`. Failures are queued in `localStorage["lx360.pendingLead"]` with a retry button; the PDF stays available.

## Options compared
| | Cloudflare Workers + D1 (+ Email via MailChannels/Resend/SMTP relay) | Supabase (Postgres + Edge Functions) | Own VPS in Iran (PHP/Node + MySQL + domain SMTP) |
|---|---|---|---|
| Reachability from Iran | Cloudflare edge generally reachable but has had intermittent filtering; `*.workers.dev` often blocked → must use a custom subdomain (api.lignox.ir) | `*.supabase.co` has been unreliable/blocked at times; sanctions-related account/payment risk | Best and most predictable for Iranian users; also keeps data inside Iran |
| Sending email | Needs third-party API (Resend/Postmark/SES) — payment from Iran is hard; deliverability to Iranian mailboxes varies | Same (needs external SMTP/API) | Domain SMTP on own server or Iranian mail host; set SPF/DKIM/DMARC; deliverability to Gmail needs care |
| Cost | Free tier sufficient for P0 | Free tier sufficient; paid from $25/mo | VPS ~ low monthly cost in Rials; ops time |
| Ops / security | Minimal ops; secrets in Worker env | Low ops; RLS required | Full responsibility (patching, backups, TLS) |
| Payment/sanctions risk | Medium (card needed for paid tiers) | Medium–high | Low |

**Recommendation for P0:** a small **own VPS (or Iranian cloud) at `api.lignox.ir`** running a minimal Node/PHP service + SQLite/MySQL + domain SMTP, because both the users and the founder are best served by infrastructure reachable from Iran and payable in Rials. Keep the static site on GitHub Pages. If the founder prefers zero-ops and accepts reachability risk, Cloudflare Workers + D1 on a custom domain is the second choice.

## Required environment variables (server only — never in this repo)
```
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
MAIL_FROM="LignoX <no-reply@lignox.ir>"
ADMIN_NOTIFICATION_EMAIL=        # founder inbox — server env only, never in frontend or repo
ALLOWED_ORIGIN=https://lignox.ir
DATABASE_URL=
RATE_LIMIT_PER_IP_PER_HOUR=10
REPORT_LINK_SECRET=              # HMAC for unguessable, expiring report links
```

## Minimal API
- `POST /v1/leads` — validate (server-side), rate-limit, idempotent on `assessmentId`; store assessment summary, consents (+ timestamp + consent version 1.0); if `consents.email` → queue user email (subject «گزارش اختصاصی عارضه‌یابی ۳۶۰ درجه سازمان شما | LignoX», HTML + text, PDF attachment or signed link); if `consents.contact` → queue founder email «[LignoX 360] فرصت جدید مشاوره سازمانی — {org}» with the internal brief (scores, lead class, top findings, consulting topics, needs outside LignoX). **No founder email without contact consent** (the frontend already strips contact fields and internal scores from the payload in that case).
- `POST /v1/leads/:id/resend` (admin), `DELETE /v1/leads/:id` (data deletion), `POST /v1/consent/revoke`.
- Email queue table with status (queued/sent/failed), retry with backoff, failure log, duplicate prevention.

## Server-side PDF
P0 uses the browser's print-to-PDF. For email attachments the server needs its own renderer (headless Chromium/Puppeteer rendering `/360/report/` with posted data, or a PDF library with Vazirmatn embedded).

## Minimal tables
organizations, respondents, assessments (id, model_version, bank_version, answers_json, indices_json, created_at), consents (assessment_id, email, contact, version, at, revoked_at), leads (assessment_id, sos, cos, class, status New→…→Won/Lost, notes), email_jobs, email_log, admin_users, audit_log.

## Admin panel & market dashboard
Not possible on static hosting. After the API exists: a password-protected admin (list/filter leads by industry, size, ERP necessity/readiness, fit, consulting type, consent, date; notes; status pipeline; CSV export; resend) and aggregated market charts (started/completed assessments, drop-off per step, common findings, required modules, needs not covered by LignoX). Benchmarks only when sample size and anonymisation are sufficient.
