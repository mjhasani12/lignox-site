/* LignoX 3.0 — shared motion system. Lives at /assets/v3/motion.js
   Exposes window.LX. Auto-inits [data-reveal], [data-count], [data-progress], .sd-* fallbacks.
   Rules: content is always in the DOM; motion only explains relations; one shared rAF loop;
   everything pauses off-screen and when the tab is hidden; reduced-motion = final states.
   Public API (stable — every area uses it):
     LX.reduced()                     -> boolean (system setting or footer toggle)
     LX.setReduced(bool)              -> persist toggle (localStorage "lx-reduce")
     LX.fa(n, digits)                 -> Persian digits
     LX.reveal(root?)                 -> observe [data-reveal] inside root
     LX.countUp(el)                   -> animate el[data-count] (final value already in DOM)
     LX.onVisible(el, cb, opts)       -> cb(true|false) when el enters/leaves viewport
     LX.stickySteps(container, onStep)-> activates .story-step children, onStep(index, el)
     LX.progress(el, cb)              -> cb(p 0..1) as el scrolls through viewport (shared rAF)
     LX.loop(fn)                      -> add per-frame fn(t); returns remove()
     LX.tabs(tablistEl, onChange)     -> accessible tabs with sliding indicator
   ---- v2 (motion mandate): GSAP + ScrollTrigger + Lenis, vendored in /assets/v3/vendor/ (Three.js + ECharts in /assets/vendor/) ----
     LX.ready                         -> Promise<{gsap, ScrollTrigger, Flip, lenis, reduced}> (libs load lazily;
                                         under reduced motion gsap is still provided but helpers go static)
     LX.motion(fn)                    -> fn(gsap, ScrollTrigger) runs ONLY when motion allowed (else page stays static/final)
     LX.pin(el, {steps, onStep, scrub, build(tl), start, endPer, mobile}) -> pinned scrub section; returns ScrollTrigger
     LX.scrub(trigger, build(tl), {start,end,scrub}) -> scroll-linked timeline (no pin)
     LX.flow(svgEl, {color, r, glow, speed}) -> data-flow packets: .send(path,{dur,reverse,color,onDone}), .loop(paths,ms), .stop()
     LX.draw(scope)                   -> [data-draw] SVG paths draw themselves with scroll (line drawing)
     LX.words(el)                     -> animated typography: splits by WORD (Persian-safe, never letters) and rises words
     LX.magnetic(el, strength)        -> magnetic hover (auto on [data-magnetic]); [data-glow] gets cursor-aware --mx/--my
     LX.shared(el, name)              -> view-transition-name for shared-element page transitions (auto on [data-vt])
     LX.lenis                         -> Lenis instance (desktop fine-pointer only; null on touch / reduced)
     LX.three()                       -> Promise<THREE> lazy import of /assets/vendor/three/three.module.min.js
     LX.echarts()                     -> Promise<echarts> lazy load of /assets/vendor/echarts/echarts.min.js
   ---- page transitions / View Transitions ----
     LX.vt(update, {name})            -> same-document view transition around update() (falls back to plain update;
                                         skipped under reduced motion). Returns Promise.
     LX.go(url)                       -> navigate; cross-document transitions come from @view-transition in lx3.css
     LX.morph(fromEl, toEl, name)     -> give two elements the same view-transition-name across an update
     LX.canvas(el, draw, {dpr})       -> DPR-capped (1.5) canvas sizing helper; pauses draw off-screen
*/
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  root.classList.add("js");
  var mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  try { if (localStorage.getItem("lx-reduce") === "1") root.classList.add("lx-reduce"); } catch (e) {}

  var LX = window.LX = window.LX || {};
  LX.reduced = function () { return mq.matches || root.classList.contains("lx-reduce"); };
  LX.setReduced = function (on) {
    root.classList.toggle("lx-reduce", !!on);
    try { localStorage.setItem("lx-reduce", on ? "1" : "0"); } catch (e) {}
    doc.dispatchEvent(new CustomEvent("lx:motion", { detail: { reduced: LX.reduced() } }));
  };
  LX.fa = function (n, d) {
    return Number(n).toLocaleString("fa-IR", { maximumFractionDigits: d == null ? 0 : d, useGrouping: true });
  };

  /* ---------- shared rAF loop ---------- */
  var fns = [], running = false;
  function tick(t) {
    if (!fns.length || doc.hidden) { running = false; return; }
    for (var i = 0; i < fns.length; i++) { try { fns[i](t); } catch (e) {} }
    requestAnimationFrame(tick);
  }
  function kick() { if (!running && fns.length && !doc.hidden) { running = true; requestAnimationFrame(tick); } }
  LX.loop = function (fn) { fns.push(fn); kick(); return function () { var i = fns.indexOf(fn); if (i > -1) fns.splice(i, 1); }; };
  doc.addEventListener("visibilitychange", kick);

  /* ---------- visibility ---------- */
  LX.onVisible = function (el, cb, opts) {
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting, e); }); }, opts || { rootMargin: "80px 0px" });
    io.observe(el); return io;
  };

  /* ---------- P1 reveal ---------- */
  var revIO = ("IntersectionObserver" in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); revIO.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }) : null;
  LX.reveal = function (scope) {
    var els = (scope || doc).querySelectorAll("[data-reveal]:not(.is-in)");
    els.forEach(function (el) {
      if (!revIO || LX.reduced()) { el.classList.add("is-in"); return; }
      var r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.9 && r.bottom > 0) { el.classList.add("is-in"); return; } // above the fold: no reveal
      revIO.observe(el);
    });
  };

  /* ---------- P5 count-up (final value is in DOM from the start) ---------- */
  LX.countUp = function (el) {
    var to = parseFloat(el.getAttribute("data-count")), dec = parseInt(el.getAttribute("data-dec") || "0", 10);
    var suf = el.getAttribute("data-suffix") || "";
    var final = LX.fa(to, dec) + suf;
    if (LX.reduced() || isNaN(to)) { el.textContent = final; return; }
    var t0 = null, dur = 900;
    el.setAttribute("aria-label", final);
    var stop = LX.loop(function (t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = LX.fa(to * e, dec) + suf;
      if (k >= 1) { el.textContent = final; stop(); }
    });
  };
  function initCounts(scope) {
    (scope || doc).querySelectorAll("[data-count]").forEach(function (el) {
      if (el.__lxc) return; el.__lxc = 1;
      var io = LX.onVisible(el, function (v) { if (v) { LX.countUp(el); if (io && io.disconnect) io.disconnect(); } }, { threshold: 0.4 });
    });
  }

  /* ---------- P3 progress (fallback for animation-timeline) ---------- */
  var progs = [];
  LX.progress = function (el, cb) { progs.push({ el: el, cb: cb, last: -1 }); ensureScroll(); measure(); };
  var scrollBound = false, dirty = true, stopScroll = null;
  function ensureScroll() {
    if (scrollBound) return; scrollBound = true;
    addEventListener("scroll", function () { dirty = true; if (!stopScroll) stopScroll = LX.loop(frame); }, { passive: true });
    addEventListener("resize", function () { dirty = true; measure(); }, { passive: true });
  }
  var idle = 0;
  function frame() {
    if (!dirty) { if (++idle > 30) { stopScroll(); stopScroll = null; idle = 0; } return; }
    idle = 0; dirty = false; measure();
  }
  function measure() {
    var vh = innerHeight;
    for (var i = 0; i < progs.length; i++) {
      var p = progs[i], r = p.el.getBoundingClientRect();
      var v = (vh - r.top) / (r.height + vh); v = v < 0 ? 0 : v > 1 ? 1 : v;
      if (LX.reduced()) v = 1;
      if (Math.abs(v - p.last) > 0.001) { p.last = v; p.cb(v); }
    }
  }
  var nativeSD = window.CSS && CSS.supports && CSS.supports("animation-timeline: view()");
  function initProgress(scope) {
    (scope || doc).querySelectorAll("[data-progress]").forEach(function (el) {
      if (el.__lxp) return; el.__lxp = 1;
      var target = el.getAttribute("data-progress") === "self" ? el : (el.querySelector(el.getAttribute("data-progress")) || el);
      LX.progress(el, function (p) { target.style.setProperty("--p", p.toFixed(3)); });
    });
    if (!nativeSD) {
      (scope || doc).querySelectorAll(".sd-fill").forEach(function (el) {
        if (el.__lxs) return; el.__lxs = 1;
        LX.progress(el, function (p) { el.style.setProperty("--p", Math.min(1, Math.max(0, (p - .15) / .5)).toFixed(3)); });
      });
    }
  }

  /* ---------- P2 sticky storytelling ---------- */
  LX.stickySteps = function (container, onStep) {
    var steps = [].slice.call(container.querySelectorAll(".story-step")), cur = -1;
    function set(i) {
      if (i === cur) return; cur = i;
      steps.forEach(function (s, k) { s.classList.toggle("is-active", k === i); });
      if (onStep) onStep(i, steps[i]);
    }
    if (!("IntersectionObserver" in window)) { set(0); return set; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) set(steps.indexOf(e.target)); });
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach(function (s) { io.observe(s); });
    set(0);
    return set;
  };

  /* ---------- accessible tabs with sliding indicator ---------- */
  LX.tabs = function (list, onChange) {
    var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
    var ind = list.querySelector(".tab-ind");
    if (!ind) { ind = doc.createElement("span"); ind.className = "tab-ind"; ind.setAttribute("aria-hidden", "true"); list.appendChild(ind); }
    function place(t) {
      ind.style.width = t.offsetWidth + "px";
      ind.style.left = "0px";
      ind.style.transform = "translateX(" + t.offsetLeft + "px)";
    }
    function sel(t, focus) {
      tabs.forEach(function (x) {
        var on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1;
        var p = x.getAttribute("aria-controls"); if (p && doc.getElementById(p)) doc.getElementById(p).hidden = !on;
      });
      place(t); if (focus) t.focus(); if (onChange) onChange(t, tabs.indexOf(t));
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { sel(t); });
      t.addEventListener("keydown", function (e) {
        var j = null, n = tabs.length;
        if (e.key === "ArrowLeft") j = (i + 1) % n;        // RTL: left = next
        if (e.key === "ArrowRight") j = (i - 1 + n) % n;
        if (e.key === "Home") j = 0; if (e.key === "End") j = n - 1;
        if (j !== null) { e.preventDefault(); sel(tabs[j], true); }
      });
    });
    var start = tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0];
    sel(start);
    addEventListener("resize", function () { var a = list.querySelector('[aria-selected="true"]'); if (a) place(a); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { var a = list.querySelector('[aria-selected="true"]'); if (a) place(a); });
    return sel;
  };


  /* =================== v2: GSAP / ScrollTrigger / Lenis layer =================== */
  var ME = doc.currentScript || doc.querySelector('script[src*="motion.js"]');
  var VEND = new URL("vendor/", ME.src).href;
  var ROOTV = new URL("../vendor/", ME.src).href;   /* /assets/vendor/ (three, echarts) */
  function load(src) { return new Promise(function (res, rej) { var s = doc.createElement("script"); s.src = src; s.async = false; s.onload = res; s.onerror = rej; doc.head.appendChild(s); }); }
  var fine = window.matchMedia && matchMedia("(pointer:fine)").matches;
  LX.lenis = null;
  LX.ready = (window.gsap ? Promise.resolve() : load(VEND + "gsap/gsap.min.js"))
    .then(function () { return window.ScrollTrigger ? 0 : load(VEND + "gsap/ScrollTrigger.min.js"); })
    .then(function () { return window.Flip ? 0 : load(VEND + "gsap/Flip.min.js"); })
    .then(function () {
      var g = window.gsap; g.registerPlugin(window.ScrollTrigger, window.Flip);
      g.defaults({ ease: "power3.out", duration: .7 });
      if (!LX.reduced() && fine && innerWidth > 960 && !/[?&]nolenis/.test(location.search)) {
        return load(VEND + "lenis/lenis.min.js").then(function () {
          try {
            var l = new window.Lenis({ lerp: .1, smoothWheel: true, anchors: { offset: -90 }, autoRaf: false });
            l.on("scroll", window.ScrollTrigger.update);
            g.ticker.add(function (t) { l.raf(t * 1000); }); g.ticker.lagSmoothing(0);
            LX.lenis = l; root.classList.add("lenis");
            new MutationObserver(function () { doc.body.classList.contains("lx-lock") ? l.stop() : l.start(); }).observe(doc.body, { attributes: true, attributeFilter: ["class"] });
          } catch (e) {}
        }, function () {});
      }
    })
    .then(function () { return { gsap: window.gsap, ScrollTrigger: window.ScrollTrigger, Flip: window.Flip, lenis: LX.lenis, reduced: LX.reduced() }; })
    .catch(function () { return { gsap: null, ScrollTrigger: null, reduced: true }; });
  doc.addEventListener("lx:motion", function () { if (LX.lenis) { LX.reduced() ? LX.lenis.stop() : LX.lenis.start(); } });

  LX.motion = function (fn) { return LX.ready.then(function (r) { if (r.gsap && !LX.reduced()) return fn(r.gsap, r.ScrollTrigger, r); }); };

  LX.pin = function (el, o) {
    o = o || {};
    return LX.ready.then(function (r) {
      if (!r.gsap || LX.reduced()) { if (o.onStep) o.onStep(o.staticStep == null ? (o.steps || 1) - 1 : o.staticStep, 1); return null; }
      var mm = innerWidth <= 960;
      if (mm && o.mobile === false) { if (o.onStep) o.onStep((o.steps || 1) - 1, 1); return null; }
      var steps = o.steps || 1, last = -1;
      var tl = r.gsap.timeline({ defaults: { ease: "none" } });
      if (o.build) o.build(tl);
      var st = r.ScrollTrigger.create({
        trigger: el, start: o.start || "top top", end: "+=" + Math.round((o.endPer || (mm ? 70 : 100)) * steps) + "%",
        pin: o.pin === false ? false : true, scrub: o.scrub == null ? .6 : o.scrub, animation: tl, anticipatePin: 1,
        snap: o.snap ? { snapTo: 1 / Math.max(1, steps - 1), duration: { min: .2, max: .6 }, ease: "power1.inOut" } : false,
        onUpdate: function (s) { var i = Math.min(steps - 1, Math.floor(s.progress * steps * .999)); if (i !== last) { last = i; if (o.onStep) o.onStep(i, s.progress); } if (o.onProgress) o.onProgress(s.progress); }
      });
      if (o.onStep) o.onStep(0, 0);
      return st;
    });
  };
  LX.scrub = function (trigger, build, o) {
    o = o || {};
    return LX.motion(function (g) {
      var tl = g.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: trigger, start: o.start || "top 85%", end: o.end || "bottom 30%", scrub: o.scrub == null ? .5 : o.scrub } });
      build(tl, g); return tl;
    });
  };

  /* data-flow packets along SVG paths */
  LX.flow = function (svg, o) {
    o = o || {}; var NS = "http://www.w3.org/2000/svg", live = [], vis = true, auto = null;
    var layer = doc.createElementNS(NS, "g"); layer.setAttribute("class", "lx-packets"); layer.setAttribute("aria-hidden", "true"); svg.appendChild(layer);
    LX.onVisible(svg, function (v) { vis = v; });
    function send(path, opt) {
      opt = opt || {};
      if (LX.reduced() || !vis) { if (opt.onDone) setTimeout(opt.onDone, LX.reduced() ? 0 : 50); return; }
      var len = path.getTotalLength(), g = doc.createElementNS(NS, "g"), c = doc.createElementNS(NS, "circle"), h = doc.createElementNS(NS, "circle");
      var col = opt.color || o.color || "#D9B98A", r = opt.r || o.r || 4.5;
      h.setAttribute("r", r * 2.6); h.setAttribute("fill", col); h.setAttribute("opacity", ".22");
      c.setAttribute("r", r); c.setAttribute("fill", col);
      g.appendChild(h); g.appendChild(c); layer.appendChild(g);
      var t0 = null, dur = opt.dur || o.dur || 1100, rev = !!opt.reverse;
      var stop = LX.loop(function (t) {
        if (t0 === null) t0 = t; var k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        var p = path.getPointAtLength((rev ? 1 - e : e) * len);
        g.setAttribute("transform", "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")");
        g.setAttribute("opacity", k > .9 ? (1 - k) * 10 : 1);
        if (k >= 1) { stop(); layer.removeChild(g); if (opt.onDone) opt.onDone(); }
      });
      live.push(stop);
    }
    function loop(paths, ms) {
      if (auto) clearInterval(auto);
      auto = setInterval(function () { if (!vis || doc.hidden || LX.reduced()) return; var p = paths[Math.floor(Math.random() * paths.length)]; send(p, { dur: 1500 + Math.random() * 900, reverse: Math.random() < .3, color: o.ambient || "rgba(217,185,138,.75)", r: 3 }); }, ms || 900);
    }
    return { send: send, loop: loop, stop: function () { if (auto) clearInterval(auto); live.forEach(function (s) { s(); }); } };
  };

  /* line drawing on scroll */
  LX.draw = function (scope) {
    var els = [].slice.call((scope || doc).querySelectorAll("[data-draw]"));
    els.forEach(function (p) { var L = p.getTotalLength ? p.getTotalLength() : 0; p.style.strokeDasharray = L; p.style.strokeDashoffset = LX.reduced() ? 0 : L; p.__len = L; });
    LX.motion(function (g) {
      els.forEach(function (p) { g.to(p, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: p.closest("[data-draw-trigger]") || p, start: "top 85%", end: "bottom 45%", scrub: .6 } }); });
    }).then(function () { if (LX.reduced()) els.forEach(function (p) { p.style.strokeDashoffset = 0; }); });
  };

  /* animated typography — split by words (Persian letters must stay connected) */
  LX.words = function (el, o) {
    o = o || {};
    if (!el || el.__w) return; el.__w = 1;
    var label = el.textContent.replace(/\s+/g, " ").trim();
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = doc.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w) return; if (/^\s+$/.test(w)) { frag.appendChild(doc.createTextNode(w)); return; }
            var o2 = doc.createElement("span"); o2.className = "lx-w"; var i = doc.createElement("span"); i.className = "lx-wi"; i.textContent = w; o2.appendChild(i); frag.appendChild(o2);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && !n.classList.contains("lx-w")) walk(n);
      });
    })(el);
    el.setAttribute("aria-label", label);
    [].slice.call(el.querySelectorAll(".lx-w")).forEach(function (w) { w.setAttribute("aria-hidden", "true"); });
    return LX.motion(function (g) {
      var wi = el.querySelectorAll(".lx-wi");
      return g.from(wi, { yPercent: 110, rotate: o.rotate == null ? -4 : o.rotate, opacity: 0, duration: o.duration || .9, ease: "power4.out", stagger: o.stagger || .06, delay: o.delay || 0,
        scrollTrigger: o.scroll ? { trigger: el, start: "top 85%" } : undefined });
    });
  };

  /* magnetic buttons + cursor-aware glow */
  LX.magnetic = function (el, k) {
    if (!fine || el.__mag) return; el.__mag = 1; k = k || .28;
    el.addEventListener("pointermove", function (e) {
      if (LX.reduced()) return; var r = el.getBoundingClientRect();
      var x = (e.clientX - r.left - r.width / 2) * k, y = (e.clientY - r.top - r.height / 2) * k;
      el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
      el.style.setProperty("--mx", (e.clientX - r.left) + "px"); el.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
    el.addEventListener("pointerleave", function () { el.style.transform = ""; });
  };
  function glow(el) {
    if (el.__glow) return; el.__glow = 1;
    el.addEventListener("pointermove", function (e) { var r = el.getBoundingClientRect(); el.style.setProperty("--mx", (e.clientX - r.left) + "px"); el.style.setProperty("--my", (e.clientY - r.top) + "px"); });
  }

  /* shared element view transitions */
  LX.shared = function (el, name) { if (el && name) el.style.viewTransitionName = name; };
  function initShared(scope) {
    (scope || doc).querySelectorAll("[data-vt]").forEach(function (el) {
      if (el.tagName === "A" || el.hasAttribute("data-vt-click")) {
        el.addEventListener("click", function () { el.style.viewTransitionName = el.getAttribute("data-vt"); });   // only the clicked card carries the name
      } else LX.shared(el, el.getAttribute("data-vt"));
    });
  }
  /* reset clicked-card names when coming back via bfcache */
  addEventListener("pageshow", function () { doc.querySelectorAll("a[data-vt]").forEach(function (a) { a.style.viewTransitionName = ""; }); });

  LX.three = function () { return import(ROOTV + "three/three.module.min.js"); };
  var ech = null;
  LX.echarts = function () { return ech || (ech = window.echarts ? Promise.resolve(window.echarts) : load(ROOTV + "echarts/echarts.min.js").then(function () { return window.echarts; })); };

  /* ---------- View Transitions helpers ---------- */
  LX.vt = function (update, o) {
    o = o || {};
    if (!doc.startViewTransition || LX.reduced()) { update(); return Promise.resolve(); }
    if (o.name) root.setAttribute("data-vt", o.name);
    var t = doc.startViewTransition(function () { update(); });
    return t.finished.then(function () { root.removeAttribute("data-vt"); }, function () { root.removeAttribute("data-vt"); });
  };
  LX.morph = function (a, b, name, update) {
    if (a) a.style.viewTransitionName = name;
    return LX.vt(function () { if (a) a.style.viewTransitionName = ""; if (b) b.style.viewTransitionName = name; if (update) update(); })
      .then(function () { if (b) b.style.viewTransitionName = ""; });
  };
  LX.go = function (url) { location.href = url; };
  /* mark navigation direction for cross-document transitions (back = reverse slide) */
  addEventListener("pagereveal", function (e) {
    try { if (e.viewTransition && navigation && navigation.activation) { var t = navigation.activation.navigationType; root.setAttribute("data-nav", t === "traverse" ? "back" : "push"); e.viewTransition.finished.then(function () { root.removeAttribute("data-nav"); }); }
      if (e.viewTransition && LX.reduced()) e.viewTransition.skipTransition(); } catch (er) {}
  });
  LX.canvas = function (el, draw, o) {
    o = o || {}; var cap = o.dpr || 1.5, ctx = el.getContext("2d"), vis = false, stop = null;
    function size() { var r = el.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, cap); el.width = Math.round(r.width * d); el.height = Math.round(r.height * d); ctx.setTransform(d, 0, 0, d, 0, 0); return r; }
    var r = size(); addEventListener("resize", function () { r = size(); }, { passive: true });
    LX.onVisible(el, function (v) { vis = v; if (v && !stop && !LX.reduced()) stop = LX.loop(function (t) { draw(ctx, r.width, r.height, t); }); if (!v && stop) { stop(); stop = null; } });
    if (LX.reduced()) draw(ctx, r.width, r.height, 0);
    return { resize: size };
  };

  function initV2(scope) {
    (scope || doc).querySelectorAll("[data-magnetic]").forEach(function (el) { LX.magnetic(el, parseFloat(el.getAttribute("data-magnetic")) || .28); });
    (scope || doc).querySelectorAll("[data-glow]").forEach(glow);
    (scope || doc).querySelectorAll("[data-words]").forEach(function (el) { LX.words(el, { scroll: el.getAttribute("data-words") === "scroll" }); });
    initShared(scope);
    if ((scope || doc).querySelector("[data-draw]")) LX.draw(scope);
  }
  LX.init = function (scope) { LX.reveal(scope); initCounts(scope); initProgress(scope); initV2(scope); };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", function () { LX.init(); });
  else LX.init();
  if (mq.addEventListener) mq.addEventListener("change", function () { doc.dispatchEvent(new CustomEvent("lx:motion", { detail: { reduced: LX.reduced() } })); });
})();
