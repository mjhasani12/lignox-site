# LignoX.ir — Website audit (before v2)

Baseline: `main` @ `b7a7202` ("Replace order simulator with interactive 3D viewer demo on /3d-ar/#try"), tagged **`pre-v2-backup`**. Audited 2026-12-06.

## Hosting & architecture
| Item | Finding |
|---|---|
| Hosting | GitHub Pages, repo `mjhasani12/lignox-site`, branch `main`, custom domain via `CNAME` = `lignox.ir` |
| Frontend | Hand-written static HTML, one `index.html` per route folder (26 HTML files). No build step, no framework, no package.json |
| CSS | ~470 lines of inline `<style>` **duplicated in every page** (home has its own superset). No external stylesheet |
| JS | Small inline IIFEs per page (menu toggle, reveal, scroll effects). `assets/js/viewer3d.js` + vendored three.js for `/3d-ar/` |
| Backend / API / DB / CMS | **None.** No forms post anywhere; contact = `tel:+989379196117`. No admin, no database, no email |
| Analytics | None found (no GA/Matomo/Yektanet/etc.) — good for confidential assessments |
| Jekyll | No `.nojekyll`; Pages runs Jekyll, which ignores folders starting with `_` (used for v2 sources/tests/docs) |

## Pages (26 HTML)
`/`, `/features/`, `/docs/`, `/docs/demo/` (redirect stub, noindex), `/about/`, `/contact/`, `/3d-ar/`, `/ai/`, `/manufacturing-dashboard/`, `/sales/`, `/order-management/`, `/product-engineering/`, `/technical-documents/`, `/production-planning/`, `/production-control/`, `/shop-floor-display/`, `/material-planning/`, `/warehouse/`, `/outsourcing/`, `/projects-time/`, `/communication/`, `/hr/`, `/workflow/`, `/print-templates/`, `/security/`, `/404.html`. Plus a verification file `6aae5a7343f12e181a570834e4d7867b.txt` (kept).

## Visual identity (extracted tokens — kept unchanged in v2)
```
--night:#060a13 --navy:#0a1222 --deep:#0f1c33 --panel:#111d33 --line-d:rgba(150,180,255,.14)
--text-d:#e9eef7 --muted-d:#a5b2c6 --light:#f2f5f9 --light-2:#e6ebf2 --ink:#0b1424 --muted-l:#4b586b
--blue:#2f7bff --blue-2:#5b9bff --cyan:#2ad1f5 --green:#34d399 --violet:#8b7cf6 --gold:#bd9055
light-section link/accent #1559d6 · radii 10/16/24 · --wide:1280px · ease cubic-bezier(.2,.7,.15,1)
```
Fonts: **Vazirmatn Variable** (OFL, self-hosted woff2) + **IBM Plex Mono Medium** (OFL). Logo: `assets/p7/logo-white.webp` (dark bg), `assets/img/logo.jpg` (light bg), `logo-mark.png`, favicons. Dark navy sections alternating with light grey sections, blue CTA pills, gold accent for notes. FLOW/PLAN/VISION/AI slabs use cyan/green/blue/violet — kept only there; v2 adds no new hues (charts use blue/sky/gold/brown from the same palette).

## Assets
5.4 MB `assets/`: ~120 real product screenshots (`assets/app/*.webp`, 800 px + full), hero/dashboard shots (`assets/p7`), founder photo (`assets/img/mohammad-javad-hassani.*`), og-image, three.js. Five large PNGs in repo root (`d-*.png`, ~1 MB total) appear unused (kept; not deleted).

## SEO
Good baseline: per-page title/description/canonical/OG/Twitter, JSON-LD (Organization, Person, WebSite, WebPage, SoftwareApplication, FAQ on some pages), `sitemap.xml` (24 URLs, lastmod 2026-11-06), `robots.txt` allow-all. Gaps: no BreadcrumbList; titles positioned only as "furniture production software".

## Mobile / a11y
Responsive with breakpoints 1024/860/640, hamburger menu, skip link, focus styles, reduced-motion support, `aria-*` on FAQ. Fine.

## Issues found
1. CSS duplicated in 26 files → every style change = 26 edits (v2 adds shared `/assets/v2/v2.css` + `nav.css` for new pages and the header; legacy inline CSS left intact to avoid regressions).
2. In light sections, `.light a{color:#1559d6}` overrides `.btn-primary` text colour (blue text on blue button) — fixed in `nav.css`.
3. Navigation listed only 6 items; no route to AI/agents vision, consulting, diagnostics.
4. No privacy/terms page.
5. Founder photo used in JSON-LD of `/` and `/about/` and on `/about/` → removed (brief: no personal photos). Image file kept in repo, unreferenced.
6. Positioning text outdated vs. v2 brief ("سیستم‌عامل تولید برای صنعت مبلمان").

## Claims on the live site that may conflict with capability statuses (not changed in meaning)
- **MES**: `/production-control/` and FAQ answer «آیا LignoX شامل MES و کنترل اجرای تولید است؟ — بله». Presented as fully available. v2 keeps this (founder: "MES-like features as current site says") but the Capability Registry adds the limitation "full MES-standard coverage per factory to be checked in demo".
- **LignoX AI** described as operational (`/ai/`, «در نسخه ۱۴۰۵») while the screenshot note says the AI service was not connected in the demo — wording OK, but "operational" depends on the customer supplying an LLM API key.
- Homepage hero «سیستم‌عامل تولید» ("manufacturing operating system") + «هر آنچه یک کارخانه مبلمان لازم دارد، در یک سیستم» — implies completeness while the FAQ says LignoX has **no accounting/finance module**. v2 replaced the hero and that heading; legacy module pages unchanged.
- `/features/` "همه قابلیت‌های LignoX … در یک سیستم" — fine but there is no status labelling on legacy pages.
- `/3d-ar/` is a viewer, not a 3D design/modelling engine — v2 pages keep these clearly separate (viewer = Available, design core = In development).
