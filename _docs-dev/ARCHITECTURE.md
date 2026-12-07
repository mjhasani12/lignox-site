# Architecture — lignox.ir v2 (P0, static)

Still a static site on GitHub Pages. No backend exists yet; everything below runs in the visitor's browser.

```
/                       homepage (legacy file, content rewritten in place, legacy inline CSS kept + /assets/v2/v2.css)
/<legacy pages>/        26 original pages; only <header> nav, footer page-links and 2 asset links swapped (by _tools/build.py)
/aeis/ /agents/ /design-engine/ /consulting/ /privacy/ /resources/(+3 articles)
/360/                   LignoX 360 Scan app (intake → questionnaire → results dashboard → lead form)
/360/report/            printable A4 report (noindex, nofollow, noarchive; excluded from sitemap)

_src/pages/**.html      sources for the NEW pages (META json line + <main> inner HTML) → built into /<route>/index.html
_tools/build.py         builds _src pages with shared head/header/footer; patches legacy headers (idempotent)
_tools/gen_question_bank.py  generates the versioned question bank JSON
_tests/360/*.test.js    node:test unit + scenario tests (run: node --test _tests/360/*.test.js)
_docs-dev/              these docs (underscore folders are NOT published by GitHub Pages/Jekyll)

assets/v2/v2.css        shared stylesheet: part 1 = verbatim copy of existing tokens/components; part 2 = v2 components
assets/v2/nav.css|js    mega-menu (desktop dropdowns, mobile accordion ≤1100px), button-colour fix
assets/v2/config.js     window.LIGNOX_API_URL (empty = no backend) + contact phone
assets/v2/360/engine.js deterministic rule engine (UMD; same file used by browser and Node tests)
assets/v2/360/charts.js ECharts option builders + table fallbacks
assets/v2/360/app.js    questionnaire UI, localStorage autosave, results, lead form
assets/v2/360/report.js A4 report renderer (window.print → "Save as PDF")
assets/v2/360/data/question-bank.v1.json     107 questions (40 Scan + 7 conditional follow-ups + 60 Deep starter), 20 domains
assets/v2/360/data/capability-registry.v1.json  LignoX capabilities with status (Available/Beta/Partial/In Development/Planned/Unsupported/Unverified)
assets/v2/360/data/model-config.v1.json     weights, thresholds, contradictions, bands (versioned LX360-SCAN 0.1.0)
assets/vendor/echarts/  Apache ECharts 5.6.0 (self-hosted, Apache-2.0, LICENSE+NOTICE included)
assets/v2/qr-lignox-360.svg  QR for the report
```

## Editing
- New page content: edit `_src/pages/...` then `python3 _tools/build.py` (rebuilds new pages and re-applies the shared nav to legacy pages).
- Nav/footer links: edit `NAV` / `FOOT_PAGES` / `FOOTER` in `_tools/build.py`, rebuild.
- Questions: edit `_tools/gen_question_bank.py`, bump `BANK_VERSION`, run it, run tests.
- Capability status: edit `capability-registry.v1.json` (status + lastVerified + evidence); bump `version`.
- Backend: set `window.LIGNOX_API_URL` in `assets/v2/config.js` once the API in BACKEND_PLAN.md exists.

## Data flow (360)
intake + answers → `localStorage["lx360.state.v1"]` (this device only) → `LX360.computeAll()` → dashboard + report. Nothing leaves the browser unless `LIGNOX_API_URL` is configured AND the user ticks a consent. Demo mode (`/360/?demo=1`) uses sessionStorage and is labelled «داده نمایشی».

## Website 3.0 engineering branch

The existing static delivery described above is preserved. The new website service lives under _website. FastAPI exposes the versioned identity and organization API, psycopg persists state in the website-only PostgreSQL database, and the same-origin account shell calls the API. Compose isolates the API and database from the industrial software. See DECISIONS.md, API_CONTRACT.md and DATABASE_SCHEMA.md.
