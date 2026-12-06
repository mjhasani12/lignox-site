# Deployment

GitHub Pages serves branch `main` of `mjhasani12/lignox-site` at https://lignox.ir (`CNAME` untouched). There is no build on GitHub; built HTML is committed.

1. Work on a branch. Edit `_src/…` / assets. Run `python3 _tools/build.py`.
2. QA: `node --test _tests/360/*.test.js` (18 tests), link check (`_tools` / QA scripts in the v2 work folder), visual check desktop 1440 + mobile 390.
3. Merge to `main` and push → Pages builds automatically (1–3 min). Check: `GET /repos/mjhasani12/lignox-site/pages/builds/latest` → `status: built`.
4. Hard-refresh; CSS/JS are cache-busted by `?v=N` query strings — bump N in `_tools/build.py` and in `index.html` when changing shared CSS/JS.

Enabling the backend later: deploy the API (BACKEND_PLAN.md), set `window.LIGNOX_API_URL = "https://api.lignox.ir"` in `assets/v2/config.js`, update `/privacy/` (version 1.1) to state that online sending is active, deploy.
