# LignoX 3.0 preview — shared foundation (do not edit from other page folders)

Files: `lx3.css` (tokens, type, grid, components, chrome, motion), `motion.js` (window.LX), `chrome.js` (header, mega menu, mobile sheet, footer).

## Page template (for /preview/<section>/index.html)
```html
<!doctype html><html lang="fa" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>… | LignoX</title>
<link rel="preload" href="../../assets/fonts/Vazirmatn-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/lx3.css">
</head>
<body data-page="agents">   <!-- home|platform|solutions|agents|360|results|consulting|resources|about ; add data-hero="light" if the first section is light -->
<main id="main"> … </main>
<script src="../assets/motion.js" defer></script>
<script src="../assets/chrome.js" defer></script>
</body></html>
```
Header is `position:fixed` (68px; 56px floating capsule after scroll) — give the first section enough top padding (≥ 120px).

## Classes
Sections `.sec` `.sec.tight` `.s-dark` `.s-tint` `.s-paper`, containers `.wrap` `.wrap-wide` `.wrap-narrow`, grids `.grid.g-2/.g-3/.g-4` `.split`.
Type `.display` `.lead` `.eyebrow` (`.eyebrow.en` for Latin) `.sec-head(.center)` `.muted` `.small` `.xs` `.mono` `.num`.
Buttons `.btn` + `.btn-primary|.btn-ink|.btn-ghost|.btn-quiet` + `.btn-sm|.btn-lg`; arrow icon gets class `arr`.
Status chips `.st` + `.st-live` (فعال) `.st-beta` (آزمایشی) `.st-dev` (در حال توسعه) `.st-vision` (چشم‌انداز) `.st-unverified` `.st-demo` (داده نمایشی / Sandbox) `.st-real`. Pin to a frame corner with `.demo-flag`.
Components `.card` (`a.card` hovers), `.frame` (+`.frame-bar`), `.tabs` + `.tab[role=tab]` (use `LX.tabs(el)`), `.pick` (toggle chips, aria-pressed), `.kpi`, `.ticks`, `.steps-ol`, `details.acc`, `.note`, `.rail>i` (uses `--p`), `.atmo` (dark animated bg).
Sticky story: `.story > .story-steps > .story-step` + `.story-stage` (sticky visual) ; `LX.stickySteps(container, (i)=>{})`. On ≤960px it becomes a plain list; put a small visual in `.story-mini` inside each step.

## Motion (window.LX)
`[data-reveal]` (+`style="--i:n"` stagger) · `[data-count="87" data-suffix="٪"]` (put final value as text) · `[data-progress="self"]` sets `--p` 0..1 · `.sd-fill/.sd-rise/.sd-parallax` (CSS animation-timeline with JS fallback).
`LX.reduced()`, `LX.fa(n)`, `LX.onVisible(el,cb)`, `LX.loop(fn)` (shared rAF), `LX.progress(el,cb)`, `LX.tabs(list,cb)`, `LX.init(scope)` after injecting HTML.
Listen to `document` event `lx:motion` for reduced-motion toggle changes. Footer has a «کاهش حرکت» switch (html.lx-reduce).

## v2 motion layer (MOTION_MANDATE) — GSAP 3.15 + ScrollTrigger + Flip, Lenis 1.3 (vendored in assets/vendor/, loaded lazily by motion.js)
- `LX.ready.then(({gsap,ScrollTrigger,Flip,lenis,reduced})=>…)` ; `LX.motion((gsap,ST)=>…)` runs only when motion is allowed — write your page so the DOM is already in its FINAL state and animate with `gsap.from(...)`, so reduced-motion = static.
- `LX.pin(section,{steps:5,build:tl=>{…},onStep:(i,p)=>{},snap:true,endPer:100})` pinned cinematic scrub; on ≤960px it uses `endPer:70` (pass `mobile:false` to skip pinning on mobile and get final state).
- `LX.scrub(trigger, tl=>{…}, {start,end})` scroll-linked timeline without pin.
- `const f=LX.flow(svgEl,{color:'#D9B98A'}); f.send(pathEl,{dur:1200,reverse:false,onDone}); f.loop([paths],900)` moving data packets on SVG paths (pauses off-screen).
- `[data-draw]` on SVG paths (+ optional ancestor `[data-draw-trigger]`) = line drawing on scroll. `[data-words]` (or `data-words="scroll"`) = word-by-word animated headline (Persian-safe).
- `[data-magnetic=".25"]` magnetic CTA; `[data-glow]` cursor-aware gold glow on cards; `.btn-primary` has pointer glow automatically.
- `[data-reveal="slide|scale|clip"]` reveal variants (plain fade is not enough on its own).
- Shared-element page transitions: put `data-vt="name"` on a link/card (name applied on click) and `style="view-transition-name:name"` on the destination element. Header (`lx-header`), logo and nav indicator (`lx-nav-ind`) morph across pages automatically.
- `LX.three()` → Promise of the THREE module (/assets/vendor/three/three.module.min.js). Lazy-init on visibility, cap DPR at 1.5, pause off-screen.
- Lenis is enabled only on fine-pointer desktop (>960px) without reduced motion; it is stopped while the mobile sheet is open. Add `?nolenis` to a URL to disable it for testing.
