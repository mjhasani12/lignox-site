# LignoX Website 3.0 — Design branch plan (Hark)

Branch: `feature/lignox-website-design-v3`, created from `feature/lignox-website-engineering-v3` @ `6af6267`.
Never push to `main`, `feature/lignox-website-engineering-v3` or any other branch. Never touch Production, DNS, other repositories, or the core LignoX industrial software.

## Hard limits (from the owner)
No backend rewrite. No DB schema change. No change to scoring formulas, diagnostic logic, payment logic, security/auth, or API contracts. No removed capability. No static images replacing pages. No mockups replacing operational features. Anything that needs a backend/contract change goes to `_docs-dev/HARK_TO_CODEX.md` (append a section; do not implement).

Python/JS under `_website/*.py`, `_website/*.cjs`, `_website/migrations/` stay untouched, EXCEPT presentation-only edits in `_website/reports.py` and `_website/report_graphics.py` (layout, typography, colors, vector drawing) that keep the same inputs, field meanings and null handling. `_website/ui/*` (HTML/CSS/JS) may be redesigned but must keep every fetch call, endpoint, method, payload field, revision/conflict handling, Origin/same-origin, password-manager attributes, disabled/loading states, live regions, noindex, and fragment-token handling.

## Design system
`assets/v3/` — tokens (`lx3.css`), motion (`motion.js`: GSAP + ScrollTrigger + Flip + Lenis vendored locally; reduced-motion fallback), shared chrome (`chrome.js`: floating glass nav, animated mega menu, mobile menu, footer). Three.js and ECharts are already vendored under `assets/vendor/`.
Brand: original LignoX logo unchanged; black / gold / white / neutrals; RTL; WCAG AA; no negative letter-spacing on Persian.
Font: IRANSans is the required face but its licensed files are NOT in the repo yet. The stack is `"IRANSans", "Vazirmatn", system-ui`; drop licensed `IRANSansX` woff2 files into `assets/fonts/` and the @font-face takes over. Do not download IRANSans from unofficial sources.
Reports PDF: white, print-safe.

## Ownership (one agent per area; touch only your files; `git pull --rebase --autostash` before every push)
- D1 foundation + home + nav/mega menu + platform + ecosystem: `assets/v3/*`, `index.html`, `features/`, `ai/`, `aeis/`, new `platform/` & `ecosystem/` only if they don't exist (else redesign existing).
- D2 product/industry pages: `agents/`, order journey, industry/solution pages and module pages (`sales/ warehouse/ order-management/ production-*/ material-planning/ manufacturing-dashboard/ shop-floor-display/ product-engineering/ design-engine/ projects-time/ hr/ outsourcing/ workflow/ communication/ technical-documents/ print-templates/ 3d-ar/ docs/`) and `_src/pages/agents.html`, `_src/pages/design-engine.html`.
- D3 360 + Scan/Deep + online reports: `360/`, `_src/pages/360/`, `_website/ui/scan.*`, `deep.*`, `report-charts.js`.
- D4 PDF reports: `_website/reports.py`, `_website/report_graphics.py` (presentation only).
- D5 customer portal: `_website/ui/index.html, account.js, organization.*, orders.*, consulting.html/js, teams.*, privacy-tools.*, content.html, style.css`.
- D6 Control Center: `_website/ui/control.html, consulting-control.html, operations.*, bank.*, erasure-control.html` + a scoped admin stylesheet.
- D7 marketing/editorial: `consulting/ resources/ about/ contact/ privacy/ security/ 404.html`, `_src/pages/consulting.html, privacy.html, resources/*, aeis.html`.

Tests before every commit: `node --test _tests/360/*.test.js _website/tests/*.test.cjs` and `python _tools/linkcheck.py`. Restore `_tests/360/last-run.json` if a run changed it.
