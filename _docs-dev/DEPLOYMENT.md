# Deployment and isolated Staging

The current release instructions and approval gates are in [PRODUCTION_RUNBOOK.md](PRODUCTION_RUNBOOK.md) and [GO_LIVE_CHECKLIST.md](GO_LIVE_CHECKLIST.md). The opening GitHub Pages notes describe the historical static release only.

# Deployment

GitHub Pages serves branch `main` of `mjhasani12/lignox-site` at https://lignox.ir (`CNAME` untouched). There is no build on GitHub; built HTML is committed.

1. Work on a branch. Edit `_src/…` / assets. Run `python3 _tools/build.py`.
2. QA: `node --test _tests/360/*.test.js` (18 tests), link check (`_tools` / QA scripts in the v2 work folder), visual check desktop 1440 + mobile 390.
3. Merge to `main` and push → Pages builds automatically (1–3 min). Check: `GET /repos/mjhasani12/lignox-site/pages/builds/latest` → `status: built`.
4. Hard-refresh; CSS/JS are cache-busted by `?v=N` query strings — bump N in `_tools/build.py` and in `index.html` when changing shared CSS/JS.

Enabling the backend later: deploy the API (BACKEND_PLAN.md), set `window.LIGNOX_API_URL = "https://api.lignox.ir"` in `assets/v2/config.js`, update `/privacy/` (version 1.1) to state that online sending is active, deploy.

---

# Deployment

Use separate project names, volumes and credentials per environment. Copy .env.example to ignored .env and create a unique random DB password. WEBSITE_DATABASE_URL must point to the website container (db:5432/lignox_website), using the configured website user and encoded password. Set WEBSITE_ORIGIN to http://localhost:8000 for local use. Run docker compose -p lignox-website-dev up --build. Open /account/ and /api/v1/health on port 8000. Configure a STARTTLS SMTP service and sender to receive verification links. Provision an admin with docker compose exec api python admin.py from a trusted private terminal.

Only development supports HTTP. Staging and production need separate approved HTTPS front doors, website-only storage and SMTP settings. Deploying staging requires a host with Docker and supported outbound SMTP. Evaluate Iranian reachability through an external regional test before selecting paid hosting. The existing public GitHub Pages preview remains separate.

If port 8000 is occupied, set WEBSITE_HTTP_PORT and update WEBSITE_ORIGIN to the matching localhost URL. The local verification uses port 18160.

Set WEBSITE_MAIL_KEYS to a Fernet key from a secret manager and SMTP host/from/port/login as needed. The Compose mail service consumes the outbox. During key rotation put the new key first and retain the prior key until pending identity links have expired. External SMTP acceptance remains pending.

## Isolated local Staging

Create a private .staging.env using .staging.env.example and credentials unique to Staging. Set WEBSITE_ENV_FILE=.staging.env in the shell. Run:
    docker compose --env-file .staging.env -p lignox-website-staging -f compose.yaml -f compose.staging.yaml up -d --build --wait
Staging HTTPS is bound to localhost:18443. Copy the local root certificate from
lignox-website-staging-ingress-1:/data/caddy/pki/authorities/local/root.crt and use a dedicated development browser or explicit CA verification. Windows curl Schannel may require --ssl-no-revoke for this private CA with no published revocation endpoint. Never copy the CA private key. Use separate credentials/volumes for any approved external environment.

Before Staging startup, run python _website/staging_public.py .staging-public from a clean checkout, or choose a fresh destination and point WEBSITE_STAGING_STATIC_DIR to it. Only tracked, allowlisted public routes and assets are mirrored. The API, account and chart routes proxy to the separate app.

Current Staging separates WEBSITE_MIGRATION_DATABASE_URL from the website_runtime connection. Set WEBSITE_RUNTIME_PASSWORD on the migration side and matching WEBSITE_DATABASE_URL on API/worker. For a fresh install, the migration service creates and grants the runtime role. The API does not receive migration credentials.
