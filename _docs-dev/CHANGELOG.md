# Changelog

## v2.0.0-p0 — 2026-12-06
Added
- New pages: `/aeis/`, `/agents/`, `/design-engine/` (with drawing-engine time comparison, founder-estimate label), `/consulting/`, `/360/` (LignoX 360 Scan), `/360/report/` (A4 print/PDF, noindex), `/resources/` + 3 articles, `/privacy/` (privacy + terms).
- LignoX 360: versioned question bank (107 q), capability registry, model config, deterministic engine (OHI, OMI, DMI, ENI, ERI, ARI, LFI, DCI; EGI reserved), ERP decision engine, LignoX fit engine, findings with hypotheses, roadmap, consulting opportunities, internal SOS/COS lead class, ECharts dashboard with table fallbacks, localStorage autosave, lead form + 2 consents wired to `window.LIGNOX_API_URL` (inactive).
- Shared `assets/v2/v2.css` (existing tokens), mega-menu `assets/v2/nav.css|js`, self-hosted Apache ECharts 5.6.0, QR.
- Dev tooling (not published): `_src`, `_tools/build.py`, `_tools/gen_question_bank.py`, `_tools/linkcheck.py`, `_tests/360`, `_docs-dev`.
Changed
- Homepage: hero «هوشمندی سازمانی، فراتر از ERP», challenges, capabilities with status badges, agents, design & drawing engine, LignoX 360, consulting, industries by readiness, roadmap without dates, resources, final CTA (demo / 360 / consulting). Existing product scenes, FLOW/PLAN/VISION/AI, lifecycle, before/after, AR, story, FAQ kept.
- All 26 legacy pages: new shared header/mega-menu and footer page links (content untouched). `/about/`: founder photo replaced by the approved bio text; vision paragraph added. Founder photo removed from JSON-LD.
- sitemap.xml (34 URLs), robots.txt unchanged in meaning.
