/* LignoX alive layer: Lenis + GSAP ScrollTrigger choreography. Progressive: content is visible if this fails. */
(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = matchMedia("(max-width: 680px)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const main = document.querySelector("main");
  const header = document.querySelector(".lx-site-header");
  const hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";

  /* progress bar + header state (cheap, works even without GSAP) */
  const bar = document.createElement("div");
  bar.className = "lx-progress"; bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);
  let lastY = scrollY;
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty("--p", max > 0 ? (scrollY / max).toFixed(4) : 0);
    if (header) {
      header.classList.toggle("is-scrolled", scrollY > 24);
      const menuOpen = header.querySelector('[aria-expanded="true"]') || header.querySelector(".is-open");
      const down = scrollY > lastY + 4, up = scrollY < lastY - 4;
      if (down && scrollY > 420 && !menuOpen) header.classList.add("is-hidden");
      else if (up || scrollY < 200) header.classList.remove("is-hidden");
    }
    lastY = scrollY;
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();


  /* ambient particle network: replaced by alive-fx neural canvas */
  if (false) {
    const cvs = document.createElement("canvas");
    cvs.className = "lx-ambient"; cvs.setAttribute("aria-hidden", "true");
    document.body.prepend(cvs);
    const ctx = cvs.getContext("2d");
    let W, H, dpr, pts = [], mouse = { x: -9999, y: -9999 }, running = true;
    const gold = () => getComputedStyle(document.documentElement).getPropertyValue("--lx-gold").trim() || "#e4b974";
    let col = gold();
    function size() {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = cvs.width = innerWidth * dpr; H = cvs.height = innerHeight * dpr;
      cvs.style.width = innerWidth + "px"; cvs.style.height = innerHeight + "px";
      const n = Math.round(Math.min(70, innerWidth * innerHeight / 22000));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .25 * dpr, vy: (Math.random() - .5) * .25 * dpr, r: (Math.random() * 1.4 + .5) * dpr }));
    }
    size(); addEventListener("resize", size);
    addEventListener("pointermove", e => { mouse.x = e.clientX * dpr; mouse.y = e.clientY * dpr; }, { passive: true });
    new MutationObserver(() => { col = gold(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-lx-theme"] });
    document.addEventListener("visibilitychange", () => { running = !document.hidden; if (running) requestAnimationFrame(tick); });
    const link = 130;
    function tick() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = col; ctx.strokeStyle = col;
      const L = link * dpr;
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 160 * dpr) { p.x += dx / d * .6; p.y += dy / d * .6; }
      }
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        ctx.globalAlpha = .7; ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.283); ctx.fill();
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < L) { ctx.globalAlpha = (1 - d / L) * .22; ctx.lineWidth = dpr * .6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* cursor glow on cards */
  const glowSel = ".lx-links-grid > a, .lx-rail > a, .lx-mini-console, .lx-architecture, .lx-journey-board, .lx-assessment-map, .lx-video-frame, main [class*='card'], main [class*='tile'], main .feature, main .v2-grid > *, main .sp-grid > *";
  if (finePointer) {
    for (const el of document.querySelectorAll(glowSel)) {
      if (el.closest(".lx-site-header")) continue;
      el.classList.add("lx-glow");
      el.addEventListener("pointermove", e => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", e.clientX - r.left + "px");
        el.style.setProperty("--my", e.clientY - r.top + "px");
      });
    }
  }

  /* home marquee after hero rail (module names only, no data claims) */
  const rail = document.querySelector(".lx-command .lx-rail");
  if (rail) {
    const words = ["FLOW", "PLAN", "VISION", "AI", "LIGNOX 360", "BOM", "MES", "APS", "WAREHOUSE", "SALES", "QUALITY", "3D · AR"];
    const mq = document.createElement("div");
    mq.className = "lx-marquee"; mq.setAttribute("aria-hidden", "true");
    const track = document.createElement("div"); track.className = "lx-marquee-track";
    for (let k = 0; k < 2; k++) for (const w of words) { const s = document.createElement("span"); s.textContent = w; track.append(s); }
    mq.append(track);
    rail.after(mq);
  }

  /* hero product window: auto-cycle tabs until the user takes over */
  const panel = document.querySelector("[data-product-panel]");
  if (panel) {
    const tabs = [...panel.querySelectorAll("[data-visual]")];
    let idx = 0, auto = true, timer;
    const cycle = 4200;
    panel.style.setProperty("--lx-cycle", cycle + "ms");
    const step = () => {
      if (!auto) return;
      const r = panel.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        idx = (idx + 1) % tabs.length;
        tabs[idx].click();
        animateWindow();
      }
      timer = setTimeout(step, cycle);
    };
    tabs.forEach((t, i) => t.addEventListener("pointerdown", () => { auto = false; clearTimeout(timer); idx = i; setTimeout(animateWindow, 0); }));
    timer = setTimeout(step, cycle);
    function animateWindow() {
      const val = panel.querySelector("[data-visual-value]");
      if (val) {
        const target = parseInt(val.textContent, 10) || 0;
        let n = 0; const t0 = performance.now();
        const run = now => { const k = Math.min(1, (now - t0) / 700); n = Math.round(target * (1 - Math.pow(1 - k, 3))); val.textContent = String(n).padStart(2, "0"); if (k < 1) requestAnimationFrame(run); };
        requestAnimationFrame(run);
      }
      for (const m of panel.querySelectorAll("meter")) {
        const v = +m.value; m.value = 0;
        const t0 = performance.now();
        const run = now => { const k = Math.min(1, (now - t0) / 900); m.value = v * (1 - Math.pow(1 - k, 3)); if (k < 1) requestAnimationFrame(run); };
        requestAnimationFrame(run);
      }
      if (hasGsap) gsap.fromTo(panel.querySelectorAll("[data-visual-title], [data-visual-code], [data-visual-note], [data-visual-bars] > div"), { y: 10, opacity: 0, filter: "blur(4px)" }, { y: 0, opacity: 1, filter: "blur(0px)", duration: .5, stagger: .05, ease: "power3.out", clearProps: "filter" });
    }
    animateWindow();
  }

  /* four-layer architecture: auto-cycle + detail swap */
  const arch = document.querySelector("[data-architecture]");
  if (arch) {
    const btns = [...arch.querySelectorAll("[data-layer]")];
    const detail = arch.querySelector(".lx-architecture-detail");
    const swap = () => { detail.classList.remove("is-swapping"); void detail.offsetWidth; detail.classList.add("is-swapping"); };
    btns.forEach(b => b.addEventListener("click", swap));
    let auto = true, i = btns.findIndex(b => b.getAttribute("aria-pressed") === "true");
    btns.forEach(b => b.addEventListener("pointerdown", () => { auto = false; }));
    setInterval(() => {
      if (!auto) return;
      const r = arch.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      i = (i - 1 + btns.length) % btns.length; // bottom-up: FLOW → PLAN → VISION → AI
      btns[i].click();
    }, 3400);
  }

  /* agent console typewriter */
  const consoleText = document.querySelector(".lx-mini-console strong");
  if (consoleText && "IntersectionObserver" in window) {
    const full = consoleText.textContent;
    let typed = false;
    new IntersectionObserver(([e], obs) => {
      if (!e.isIntersecting || typed) return; typed = true; obs.disconnect();
      consoleText.textContent = ""; let k = 0;
      const t = setInterval(() => { consoleText.textContent = full.slice(0, ++k); if (k >= full.length) clearInterval(t); }, 45);
    }, { threshold: .6 }).observe(consoleText);
  }

  /* 360 counter */
  const ring = document.querySelector(".lx-assessment-map b");
  if (ring && "IntersectionObserver" in window) {
    const fmt = new Intl.NumberFormat((document.documentElement.lang || "fa").toLowerCase().startsWith("en") ? "en-US" : "fa-IR");
    new IntersectionObserver(([e], obs) => {
      if (!e.isIntersecting) return; obs.disconnect();
      const t0 = performance.now();
      const run = now => { const k = Math.min(1, (now - t0) / 1600); ring.textContent = fmt.format(Math.round(360 * (1 - Math.pow(1 - k, 4)))); if (k < 1) requestAnimationFrame(run); };
      requestAnimationFrame(run);
    }, { threshold: .5 }).observe(ring);
  }

  if (!hasGsap || !main) return;
  gsap.registerPlugin(ScrollTrigger);

  /* Lenis smooth scroll (desktop, not inside form-heavy 360 flow) */
  let lenis = null;
  if (typeof window.Lenis !== "undefined" && !small) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.addEventListener("click", e => {
      const a = e.target.closest('a[href^="#"]');
      if (e.defaultPrevented) return;
      if (!a || a.getAttribute("href").length < 2) return;
      const target = document.querySelector(a.getAttribute("href"));
      if (target) { e.preventDefault(); lenis.scrollTo(target, { offset: -80 }); history.replaceState(null, "", a.getAttribute("href")); }
    });
    window.lxLenis = lenis;
  }

  /* split words of headings (keeps <br>, <em>; splits on spaces only so Persian joining stays intact) */
  function split(el) {
    if (el.dataset.lxSplit) return [];
    el.dataset.lxSplit = "1";
    const out = [];
    const walk = node => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === 3) {
          const parts = child.textContent.split(/(\s+)/);
          if (parts.every(p => !p.trim())) continue;
          const frag = document.createDocumentFragment();
          for (const p of parts) {
            if (!p) continue;
            if (!p.trim()) { frag.append(document.createTextNode(p)); continue; }
            const w = document.createElement("span"); w.className = "lx-w";
            const i = document.createElement("span"); i.className = "lx-wi"; i.textContent = p;
            w.append(i); frag.append(w); out.push(i);
          }
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== "BR" && child.tagName !== "SVG") walk(child);
      }
    };
    walk(el);
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    return out;
  }

  /* scramble decode for latin eyebrows */
  function scramble(el) {
    const text = el.textContent, chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/·";
    let f = 0; const total = 22;
    const run = () => {
      el.textContent = [...text].map((c, i) => (c === " " || i < (f / total) * text.length) ? c : chars[(Math.random() * chars.length) | 0]).join("");
      if (++f <= total) requestAnimationFrame(run); else el.textContent = text;
    };
    run();
  }

  /* hero intro */
  const hero = document.querySelector(".lx-command") || main.querySelector(".v2-hero, .sp-hero");
  if (hero) {
    const h1 = hero.querySelector("h1");
    const words = h1 ? split(h1) : [];
    const tl = gsap.timeline({ paused: document.documentElement.classList.contains("lx-booting"), defaults: { ease: "power4.out" } });
    if (tl.paused() && window.lxReady) window.lxReady(() => tl.play());
    tl.from(words, { yPercent: 115, rotate: 4, duration: 1.1, stagger: .07 })
      .from(hero.querySelectorAll(".lx-command-copy > p:not(.lx-eyebrow), .lede, h1 + p"), { y: 24, opacity: 0, filter: "blur(6px)", duration: .9, clearProps: "filter" }, "-=.75")
      .from(hero.querySelectorAll(".lx-actions > *, .lx-command-copy > .lx-inline, .btn, .cta"), { y: 18, opacity: 0, duration: .7, stagger: .08 }, "-=.6");
    const stage = hero.querySelector(".lx-command-stage");
    if (stage) {
      tl.from(stage, { clipPath: "inset(12% 12% 12% 12% round 24px)", scale: .94, opacity: 0, duration: 1.4, ease: "expo.out" }, .15)
        .from(stage.querySelector(".lx-command-window"), { y: 60, rotateX: 18, opacity: 0, duration: 1.2 }, .55);
      gsap.to(stage, { yPercent: -8, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
      gsap.to(stage.querySelector(".lx-factory"), { scale: 1.12, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
      gsap.to(hero.querySelector(".lx-command-copy"), { yPercent: 12, opacity: .3, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
    }
    const railLinks = hero.querySelectorAll(".lx-rail > a");
    if (railLinks.length) tl.from(railLinks, { y: 30, opacity: 0, duration: .8, stagger: .08 }, "-=.9");
    hero.querySelectorAll(".lx-eyebrow[dir='ltr'], .eyebrow").forEach(e => tl.add(() => scramble(e), .1));
  }

  /* section headings, eyebrows, copy */
  for (const h of main.querySelectorAll("h2, .v2-hero ~ * h1")) {
    if (hero && hero.contains(h)) continue;
    if (h.closest(".lx-command-window")) continue;
    const ws = split(h);
    if (!ws.length) continue;
    gsap.from(ws, { yPercent: 115, rotate: 3, duration: 1, ease: "power4.out", stagger: .045, scrollTrigger: { trigger: h, start: "top 88%", once: true } });
  }
  for (const e of main.querySelectorAll(".lx-eyebrow[dir='ltr']")) {
    if (hero && hero.contains(e)) continue;
    ScrollTrigger.create({ trigger: e, start: "top 90%", once: true, onEnter: () => scramble(e) });
  }
  const copySel = ".lx-section-head > p:not(.lx-eyebrow), .lx-duo > div > p:not(.lx-eyebrow), .lx-video-section p:not(.lx-eyebrow), main section > .container > p, main section p.lede, main section > p";
  for (const p of main.querySelectorAll(copySel)) {
    if (hero && hero.contains(p)) continue;
    gsap.from(p, { y: 22, opacity: 0, filter: "blur(5px)", duration: .9, ease: "power3.out", clearProps: "filter", scrollTrigger: { trigger: p, start: "top 90%", once: true } });
  }

  /* grids: staggered 3D rise */
  const gridSel = ".lx-links-grid, .lx-journey-steps, main [class*='grid']:not(.lx-command-grid):not(.lx-journey-grid), main [class*='cards']";
  for (const g of main.querySelectorAll(gridSel)) {
    if (hero && hero.contains(g)) continue;
    const kids = [...g.children].filter(k => k.offsetParent !== null);
    if (kids.length < 2 || kids.length > 40) continue;
    gsap.set(g, { perspective: 900 });
    gsap.from(kids, { y: 46, rotateX: -14, opacity: 0, duration: .9, ease: "power3.out", stagger: { each: .07, from: "start" }, transformOrigin: "50% 0%", clearProps: "transform,opacity", scrollTrigger: { trigger: g, start: "top 85%", once: true } });
  }

  /* panels and media: clip reveal + parallax */
  for (const el of main.querySelectorAll(".lx-duo-photo, .lx-mini-console, .lx-assessment-map, .lx-video-frame, .lx-architecture, .lx-journey-board, main section img:not(.lx-factory)")) {
    if (hero && hero.contains(el)) continue;
    if (el.closest(".lx-video-frame") && el.tagName === "IMG") continue;
    gsap.from(el, { clipPath: "inset(18% 8% 18% 8% round 18px)", opacity: 0, y: 40, duration: 1.3, ease: "expo.out", clearProps: "clipPath", scrollTrigger: { trigger: el, start: "top 88%", once: true } });
  }
  for (const el of main.querySelectorAll(".lx-duo-photo, .lx-video-frame img")) {
    gsap.fromTo(el, { yPercent: -4 }, { yPercent: 4, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
  }

  /* architecture: exploded layers assemble on scroll */
  const stack = document.querySelector(".lx-stack");
  if (stack) {
    const layers = [...stack.querySelectorAll("button")];
    const tl = gsap.timeline({ scrollTrigger: { trigger: stack, start: "top 92%", end: "top 45%", scrub: .6 } });
    layers.forEach((b, i) => tl.fromTo(b, { y: (i - 1.5) * -60, x: i % 2 ? 50 : -50, rotation: i % 2 ? 4 : -4, opacity: 0 }, { y: 0, x: 0, rotation: 0, opacity: 1, ease: "power2.out", duration: 1 }, i * .08));
  }

  /* magnetic buttons */
  if (finePointer) {
    for (const b of document.querySelectorAll(".lx-button, .lx-play, main .btn")) {
      b.classList.add("lx-magnetic");
      const xTo = gsap.quickTo(b, "x", { duration: .5, ease: "power3" }), yTo = gsap.quickTo(b, "y", { duration: .5, ease: "power3" });
      b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * .25); yTo((e.clientY - r.top - r.height / 2) * .35); });
      b.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
    }
  }

  /* footer rise */
  const foot = document.querySelector("footer");
  if (foot) gsap.from(foot.children, { y: 30, opacity: 0, duration: .9, stagger: .08, ease: "power3.out", scrollTrigger: { trigger: foot, start: "top 92%", once: true } });

  /* sections: subtle depth as they leave */
  for (const s of main.querySelectorAll(":scope > section")) {
    if (s === hero) continue;
    gsap.fromTo(s, { "--lx-sec": 0 }, { "--lx-sec": 1, ease: "none", scrollTrigger: { trigger: s, start: "top bottom", end: "bottom top", scrub: true } });
  }

  addEventListener("load", () => ScrollTrigger.refresh());
})();
