/* LignoX home hero: light neural net inside the panel, count-up, check sequence, intro */
(() => {
  const hero = document.querySelector(".lx-g"); if (!hero) return;
  const off = /[?&]motion=off/.test(location.search);
  const calm = document.documentElement.classList.contains("lx-calm");
  const cv = hero.querySelector(".lx-g-net"), panel = hero.querySelector(".lx-g-panel");
  /* neural net: ~40 nodes, one canvas, paused offscreen */
  if (cv && !off) {
    const ctx = cv.getContext("2d"); let W, H, N = [], vis = true, last = 0;
    const size = () => { W = cv.width = panel.clientWidth; H = cv.height = panel.clientHeight;
      const n = Math.round(Math.min(46, W * H / 22000)); N = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .18, vy: (Math.random() - .5) * .18, p: Math.random() * 6.28 })); };
    size(); addEventListener("resize", size);
    new IntersectionObserver(e => vis = e[0].isIntersecting).observe(panel);
    const pulses = [];
    const tick = t => { requestAnimationFrame(tick); if (!vis || t - last < 30) return; const dt = calm ? .4 : 1; last = t;
      ctx.clearRect(0, 0, W, H);
      for (const a of N) { a.x += a.vx * dt; a.y += a.vy * dt; if (a.x < 0 || a.x > W) a.vx *= -1; if (a.y < 0 || a.y > H) a.vy *= -1; }
      ctx.lineWidth = 1;
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = N[i], b = N[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 190) { ctx.strokeStyle = `rgba(255,255,255,${.38 * (1 - d / 190)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          if (pulses.length < 6 && Math.random() < .0008 * dt) pulses.push({ a, b, k: 0 }); } }
      for (const a of N) { ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.arc(a.x, a.y, 1.8 + Math.sin(t / 900 + a.p) * .6, 0, 6.283); ctx.fill(); }
      for (let i = pulses.length - 1; i >= 0; i--) { const p = pulses[i]; p.k += .012 * dt; if (p.k >= 1) { pulses.splice(i, 1); continue; }
        const x = p.a.x + (p.b.x - p.a.x) * p.k, y = p.a.y + (p.b.y - p.a.y) * p.k;
        ctx.fillStyle = "rgba(190,144,85,.9)"; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.283); ctx.fill();
        ctx.fillStyle = "rgba(190,144,85,.18)"; ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.283); ctx.fill(); }
    };
    requestAnimationFrame(tick);
  }
  /* count-up */
  const num = hero.querySelector("[data-g-count]");
  if (num) { const to = +num.dataset.gCount, t0 = performance.now() + 700;
    const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / 1400)), e = 1 - Math.pow(1 - k, 3); num.textContent = Math.round(to * e) + "%"; if (k < 1) requestAnimationFrame(step); };
    off ? (num.textContent = to + "%") : requestAnimationFrame(step); }
  /* gentle float on glass cards */
  if (!off) hero.querySelectorAll(".lx-g-stat, .lx-g-item, .lx-g-checks").forEach((el, i) => { el.classList.add("lx-g-float"); el.style.animationDelay = (-i * 1.7) + "s"; });
  /* intro */
  const ltr = document.documentElement.dir === "ltr";
  (window.lxReady || (fn => addEventListener("load", fn)))(() => { const g = window.gsap; if (!g || off) return;
    g.timeline({ defaults: { ease: "power3.out" } })
      .from(".lx-g-brand", { y: 16, opacity: 0, duration: .6 })
      .from(".lx-g-pre", { y: 30, opacity: 0, duration: .7 }, "-=.3")
      .from(".lx-g-big", { y: 60, opacity: 0, duration: 1 }, "-=.5")
      .from(".lx-g-copy hr", { scaleX: 0, transformOrigin: ltr ? "left" : "right", duration: .9, stagger: .15 }, "-=.7")
      .from(".lx-g-lede, .lx-g-proof, .lx-g-cta", { y: 18, opacity: 0, duration: .7, stagger: .1 }, "-=.7")
      .from(".lx-g-card", { scale: .92, opacity: 0, duration: 1.1 }, .2)
      .from(".lx-g-checks li", { x: ltr ? -40 : 40, opacity: 0, duration: .6, stagger: .18 }, .8)
      .from(".lx-g-stat, .lx-g-item", { y: 40, opacity: 0, duration: .8, stagger: .15 }, .9)
;
  }, { once: true });
})();
/* order trip: scroll completes the stages */
(() => {
  const sec = document.querySelector(".lx-trip"); if (!sec) return;
  const steps = [...sec.querySelectorAll("[data-trip-step]")], pct = sec.querySelector("[data-trip-pct]"), list = sec.querySelector(".lx-trip-steps");
  const set = p => { p = Math.max(0, Math.min(1, p)); sec.style.setProperty("--p", p.toFixed(4)); list.style.setProperty("--p", p.toFixed(4));
    const idx = Math.min(steps.length - 1, Math.floor(p * steps.length * .999));
    steps.forEach((s, i) => { s.classList.toggle("is-done", i < idx || p >= .999); s.classList.toggle("is-now", i === idx && p < .999); });
    if (pct) pct.textContent = Math.round(p * 100) + "%"; };
  set(0);
  const desk = matchMedia("(min-width: 981px)").matches;
  const go = () => {
    const g = window.gsap, ST = window.ScrollTrigger;
    if (g && ST && desk) { g.registerPlugin(ST);
      ST.create({ trigger: sec, start: "top top", end: "+=" + Math.round(innerHeight * 2.2), pin: sec.querySelector(".lx-trip-pin"), scrub: .6, refreshPriority: 1, onUpdate: s => set(s.progress) });
    } else {
      const f = () => { const r = list.getBoundingClientRect(); set((innerHeight * .6 - r.top) / r.height); };
      addEventListener("scroll", f, { passive: true }); f();
    }
  };
  document.readyState === "complete" ? go() : addEventListener("load", go, { once: true });
})();
/* four layers: scroll stacks the plates */
(() => {
  const sec = document.querySelector(".lx-layers"); if (!sec) return;
  const plates = [...sec.querySelectorAll(".lx-ly-plate")], copies = [...sec.querySelectorAll(".lx-ly-copy")], dots = [...sec.querySelectorAll(".lx-ly-dots i")], iso = sec.querySelector(".lx-ly-iso");
  const n = plates.length, GAP = 70;
  const set = p => { p = Math.max(0, Math.min(1, p));
    const idx = Math.min(n - 1, Math.floor(p * n * .999));
    plates.forEach((pl, i) => { const t = Math.max(0, Math.min(1, p * n - i + .35));
      pl.style.setProperty("--z", (i * GAP + (1 - t) * 260).toFixed(1)); pl.style.setProperty("--o", t.toFixed(3));
      pl.classList.toggle("is-on", i === idx); pl.classList.toggle("is-past", i < idx); });
    copies.forEach((c, i) => c.classList.toggle("is-on", i === idx)); dots.forEach((d, i) => d.classList.toggle("is-on", i <= idx));
    iso.style.setProperty("--rot", (p * 30).toFixed(2)); iso.style.setProperty("--bz", (idx * GAP + 30).toFixed(1)); iso.querySelector(".lx-ly-beam").style.setProperty("--bz", (idx * GAP + 30).toFixed(1)); };
  set(0);
  const go = () => { const g = window.gsap, ST = window.ScrollTrigger;
    if (g && ST && matchMedia("(min-width: 981px)").matches) { g.registerPlugin(ST);
      ST.create({ trigger: sec, start: "top top", end: "+=" + Math.round(innerHeight * .6 * n), pin: sec.querySelector(".lx-ly-pin"), scrub: .6, refreshPriority: 2, onUpdate: s => set(s.progress) });
    } else { const f = () => { const r = sec.getBoundingClientRect(); set((innerHeight * .55 - r.top) / (r.height * .8)); }; addEventListener("scroll", f, { passive: true }); f(); }
    if (ST) { ST.sort && ST.sort(); ST.refresh(); }
  };
  document.readyState === "complete" ? go() : addEventListener("load", go, { once: true });
})();

/* home: sections roll in and out with scroll (scrubbed) */
(() => {
  if (!document.querySelector(".lx-g") || /[?&]motion=off/.test(location.search)) return;
  const go = () => { const g = window.gsap, ST = window.ScrollTrigger; if (!g || !ST) return; g.registerPlugin(ST);
    const hero = document.querySelector(".lx-g-panel") || document.querySelector(".lx-g > div");
    if (hero) g.to(hero, { scale: .92, rotateX: 6, y: 60, opacity: .35, borderRadius: 48, transformPerspective: 1400, ease: "none", scrollTrigger: { trigger: ".lx-g", start: "top top", end: "bottom top", scrub: true } });
    document.querySelectorAll("main > section:not(.lx-g):not(.lx-trip):not(.lx-layers)").forEach(sec => {
      const kids = [...sec.querySelectorAll(":scope > .lx-section-head, :scope > div, :scope > .lx-links-grid, .lx-links-grid > a, .lx-duo-photo, .lx-mini-console, .lx-assessment-map")];
      sec.classList.add("lx-roll");
      g.fromTo(sec, { rotateX: 14, y: 120, scale: .94, opacity: .2, transformPerspective: 1600, transformOrigin: "50% 0%" }, { rotateX: 0, y: 0, scale: 1, opacity: 1, ease: "none", scrollTrigger: { trigger: sec, start: "top 98%", end: "top 45%", scrub: .5 } });
      sec.querySelectorAll(".lx-links-grid > a").forEach((a, i) => g.fromTo(a, { y: 60 + i * 30, rotate: i % 2 ? 2 : -2 }, { y: 0, rotate: 0, ease: "none", scrollTrigger: { trigger: sec, start: "top 95%", end: "top 40%", scrub: .5 } }));
      sec.querySelectorAll(".lx-duo-photo, .lx-assessment-map, .lx-mini-console").forEach(el => g.fromTo(el, { y: 80, rotateY: -12, transformPerspective: 1200 }, { y: -40, rotateY: 0, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: .6 } }));
    });
    ST.sort && ST.sort(); ST.refresh();
  };
  document.readyState === "complete" ? setTimeout(go, 50) : addEventListener("load", () => setTimeout(go, 50), { once: true });
})();
