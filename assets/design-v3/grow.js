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
  addEventListener("load", () => { const g = window.gsap; if (!g || off) return;
    g.timeline({ defaults: { ease: "power3.out" } })
      .from(".lx-g-badge", { y: 16, opacity: 0, duration: .6 })
      .from(".lx-g-pre", { y: 30, opacity: 0, duration: .7 }, "-=.3")
      .from(".lx-g-big", { y: 60, opacity: 0, duration: 1 }, "-=.5")
      .from(".lx-g-copy hr", { scaleX: 0, transformOrigin: "right", duration: .9, stagger: .15 }, "-=.7")
      .from(".lx-g-lede, .lx-g-proof, .lx-g-cta", { y: 18, opacity: 0, duration: .7, stagger: .1 }, "-=.7")
      .from(".lx-g-card", { scale: .92, opacity: 0, duration: 1.1 }, .2)
      .from(".lx-g-checks li", { x: 40, opacity: 0, duration: .6, stagger: .18 }, .8)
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
      ST.create({ trigger: sec, start: "top top", end: "+=" + Math.round(innerHeight * 2.2), pin: sec.querySelector(".lx-trip-pin"), scrub: .6, onUpdate: s => set(s.progress) });
    } else {
      const f = () => { const r = list.getBoundingClientRect(); set((innerHeight * .6 - r.top) / r.height); };
      addEventListener("scroll", f, { passive: true }); f();
    }
  };
  document.readyState === "complete" ? go() : addEventListener("load", go, { once: true });
})();
