# LignoX 3.0 — shared design system (`/assets/v3/`)

Owner: D1. Other areas **use** these files; changes go through D1 (append a request to `_docs-dev/design/d1.md`).

| File | What |
|---|---|
| `tokens.css` | Design tokens only (colours, type, space, radius, motion, chart palette, status colours). Standalone-importable. |
| `lx3.css` | Full foundation: imports `tokens.css` into `@layer tokens`, then base → layout → components → chrome → motion → utilities. |
| `motion.js` | `window.LX` motion helpers (GSAP 3 + ScrollTrigger + Flip + Lenis vendored in `assets/v3/vendor/`, Three.js + ECharts in `assets/vendor/`, all lazy). |
| `chrome.js` | Floating glass header, animated mega menu (live previews), mobile/tablet sheet, footer. Real routes only. |
| `home.css`, `home.js`, `order-sim.js` | Homepage only (D1). |
| `platform.css/js`, `ecosystem.css/js`, `pages.css` | D1 pages (platform, ecosystem, features, ai, aeis). |

**Font = one token.** Always write `font-family:var(--f-fa)` (never a literal family name; in SVG use `font-family="inherit"`). Today `--f-fa` = `"Vazirmatn",system-ui` (bundled). To switch the whole site to IRANSans later: add licensed `/assets/fonts/IRANSansX-{Thin,UltraLight,Light,Regular,Medium,DemiBold,Bold,ExtraBold,Black}.woff2` and change only `--f-fa` in `tokens.css` to `"IRANSans","Vazirmatn",system-ui,Tahoma,sans-serif` — the IRANSans `@font-face` rules are already declared there and download nothing until then. `--f-en` = `var(--f-fa)`; mono = `var(--f-mono)`. Never download IRANSans from unofficial sources. Persian text never gets negative `letter-spacing`.

## Page template (public static page, any depth)
Use **root-absolute** paths — they work at any folder depth on lignox.ir and Staging.
```html
<!doctype html><html lang="fa" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>… | LignoX</title>
<link rel="preload" href="/assets/fonts/Vazirmatn-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/v3/lx3.css">
</head>
<body data-page="platform">  <!-- platform|modules|agents|360|consulting|resources|about|account|home ; add data-hero="light" if the first section is light -->
<main id="main"> … </main>
<script src="/assets/v3/motion.js" defer></script>
<script src="/assets/v3/chrome.js" defer></script>
</body></html>
```
- `data-page` marks the active top-level menu item (indicator + `aria-current`). If omitted, chrome.js matches the URL against the menu routes.
- `data-chrome="no-footer"` → header only + sheet; `data-chrome="minimal"` → logo + My LignoX only (for focused flows like Scan/checkout).
- Header is `position:fixed` (68px; 56px floating capsule after scroll, hides on scroll-down) — give the first section ≥120px top padding.
- **CSP pages** (`/account/*`, served with `default-src 'self'`): chrome.js and motion.js are CSP-safe (no inline styles/handlers in generated markup; all styles via CSSOM). Don't add inline `<script>` or `style=""` in your own markup on those pages; link `/assets/v3/tokens.css` (or `lx3.css`) as an external stylesheet.
- Logo: original LignoX logo, unchanged — `/assets/p7/logo-white.webp` on dark, `/assets/img/logo.jpg` on light.

## Menu (single source: `MENUS` in chrome.js)
Platform (how it works → `/platform/`, ecosystem map → `/ecosystem/`, FLOW/PLAN/VISION/AI module pages, design engine, AEIS) · Modules (14 real module pages; `/features/` overview) · Agents (`/agents/` + `#sales #production #warehouse #procurement` — D2 keep these ids) · LignoX 360 (`/360/`, `/resources/organizational-diagnosis/`, `/account/scan.html`) · Consulting (`/consulting/`, `/account/consulting.html`, `/contact/`) · Resources · About. Actions: **My LignoX** → `/account/`, **درخواست دمو** → `/contact/`.

## Classes
Sections `.sec` `.sec.tight` `.s-dark` `.s-tint` `.s-paper`, containers `.wrap` `.wrap-wide` `.wrap-narrow`, grids `.grid.g-2/.g-3/.g-4` `.split`.
Type `.display` `.lead` `.eyebrow` (`.eyebrow.en` for Latin) `.sec-head(.center)` `.muted` `.small` `.xs` `.mono` `.num` `.grad-text`.
Buttons `.btn` + `.btn-primary|.btn-ink|.btn-ghost|.btn-quiet` + `.btn-sm|.btn-lg`; arrow icon gets class `arr`.
Status chips `.st` + `.st-live` (فعال) `.st-beta` (آزمایشی) `.st-dev` (در حال توسعه) `.st-vision` (چشم‌انداز) `.st-unverified` (تأییدنشده) `.st-demo` (داده نمایشی) `.st-real`. Pin to a frame corner with `.demo-flag`.
Components `.card` (`a.card` hovers), `.frame` (+`.frame-bar`), `.tabs` + `.tab[role=tab]` (`LX.tabs(el)`), `.pick`, `.kpi`, `.ticks`, `.steps-ol`, `details.acc`, `.note`, `.rail>i` (uses `--p`), `.atmo` (dark animated bg).
Sticky story: `.story > .story-steps > .story-step` + `.story-stage`; `LX.stickySteps(container, (i)=>{})`. ≤960px becomes a list; put a small visual in `.story-mini` inside each step.

## Motion (window.LX) — acceptance criterion: no plain fade-ins
- `[data-reveal]` (`slide|scale|clip` variants, `--i` stagger) · `[data-count]` · `[data-progress="self"]` sets `--p` · `.sd-fill/.sd-rise/.sd-parallax`.
- `LX.reduced()`, `LX.fa(n)`, `LX.onVisible(el,cb)`, `LX.loop(fn)` (shared rAF, pauses when hidden), `LX.progress(el,cb)`, `LX.tabs(list,cb)`, `LX.init(scope)` after injecting HTML.
- `LX.ready.then(({gsap,ScrollTrigger,Flip,lenis,reduced})=>…)`; `LX.motion((gsap,ST)=>…)` runs only when motion is allowed — build the DOM in its FINAL state and animate with `gsap.from(...)`, so reduced motion = static.
- `LX.pin(section,{steps,build:tl=>{},onStep:(i,p)=>{},snap,endPer,mobile})` pinned cinematic scrub (≤960px: shorter; `mobile:false` = final state).
- `LX.scrub(trigger, tl=>{}, {start,end})`; `LX.flow(svg,{color}).send(path,{dur,reverse,onDone}) / .loop(paths,ms)` data packets on SVG paths; `[data-draw]` line drawing; `[data-words]` word-by-word headline (Persian-safe).
- `[data-magnetic=".25"]`, `[data-glow]` cursor glow, `.btn-primary` pointer glow.
- `LX.three()` → THREE module; `LX.echarts()` → echarts; `LX.canvas(el, draw)` DPR-capped 2D canvas that pauses off-screen.
- **View Transitions:** cross-document page transitions are on (`@view-transition{navigation:auto}`); header, logo and nav indicator morph automatically; back navigation gets reverse direction (`html[data-nav=back]`). Shared elements: `data-vt="name"` on a link/card (name applied on click) + `style="view-transition-name:name"` on the destination. In-page: `LX.vt(update)` wraps a DOM change; `LX.morph(fromEl,toEl,name,update)` for card→detail. All skipped under reduced motion.
- Reduced motion: system setting or footer «کاهش حرکت» toggle (`html.lx-reduce`, event `lx:motion`). Lenis only on fine-pointer desktop >960px; `?nolenis` disables.
- In app/portal/admin screens keep motion functional (state changes, skeletons, progress, toasts) — never at the cost of readability or speed.
