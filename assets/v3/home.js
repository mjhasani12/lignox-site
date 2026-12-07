/* LignoX 3.0 preview — homepage choreography */
(function () {
  "use strict";
  var doc = document, $ = function (s, r) { return (r || doc).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };
  var NS = "http://www.w3.org/2000/svg";
  var fa = function (n) { return Number(n).toLocaleString("fa-IR"); };
  var BASE = (window.LX && LX.chrome) ? LX.chrome.base : "./";

  /* ================= HERO: living ecosystem (SVG + packets) ================= */
  var NODES = {
    cust: { l: "سفارش مشتری", d: "پیش‌فاکتور و سفارش با یک کد ردیابی یکتا", h: "solutions/?p=delay#finder" },
    plan: { l: "برنامه‌ریزی", d: "تاریخ تحویل از روی ظرفیت واقعی (PLAN)", h: "platform/#node-plan" },
    prod: { l: "تولید", d: "صف و اجرای کار در ایستگاه‌ها (FLOW)", h: "platform/#node-flow" },
    wh: { l: "انبار", d: "موجودی، رسید و محصول تکمیل‌شده", h: "platform/#node-plan" },
    proc: { l: "تأمین و خرید", d: "نیازمندی مواد و خرید (MRP)", h: "solutions/?p=purchasing#finder" },
    eng: { l: "مهندسی محصول", d: "BOM، مسیر تولید و مستندات فنی", h: "platform/#node-design" },
    mgmt: { l: "داده مدیریتی", d: "داشبورد و هشدار برای تصمیم (VISION)", h: "platform/#node-vision" },
    ag: { l: "ایجنت‌های هوشمند", d: "تحلیل و پیشنهاد؛ تصمیم با انسان", h: "agents/#playground" }
  };
  var LAY = {
    wide: { vb: "0 0 640 470", w: 128, h: 46, p: { cust: [566, 70], plan: [408, 70], prod: [250, 70], wh: [84, 70], eng: [566, 250], mgmt: [326, 250], proc: [84, 250], ag: [326, 410] } },
    tall: { vb: "0 0 360 540", w: 124, h: 44, p: { cust: [268, 46], eng: [92, 46], plan: [180, 148], prod: [268, 250], wh: [92, 250], mgmt: [268, 360], proc: [92, 360], ag: [180, 478] } }
  };
  var EDGES = [["cust", "plan"], ["eng", "plan"], ["plan", "prod"], ["prod", "wh"], ["wh", "proc"], ["plan", "wh"], ["prod", "mgmt"], ["plan", "mgmt"], ["wh", "mgmt"], ["proc", "mgmt"], ["eng", "mgmt"], ["mgmt", "ag"], ["ag", "prod"]];
  var SCRIPT = [
    { e: "cust>plan", s: "ثبت سفارش", st: 0 },
    { e: "eng>plan", s: "BOM و مسیر تولید رسید", st: 0 },
    { e: "plan>wh", s: "بررسی موجودی مواد", st: 1 },
    { e: "wh>proc", s: "کسری چوب راش ← درخواست خرید", st: 1, warn: 1 },
    { e: "proc>wh", s: "مواد رسید", st: 1 },
    { e: "plan>prod", s: "در تولید · اسکلت‌سازی", st: 2 },
    { e: "prod>mgmt", s: "در تولید · رنگ‌کاری", st: 2 },
    { e: "mgmt>ag", s: "ایجنت: یک روز ریسک تأخیر", st: 2, warn: 1, decide: 1 },
    { e: "ag>prod", s: "اضافه‌کار رنگ‌کاری اعمال شد", st: 2 },
    { e: "prod>wh", s: "آماده تحویل", st: 3, ok: 1 }
  ];
  var eco = $("#eco"), svg = $("#eco-svg"), tip = $("#eco-tip");
  if (eco && svg) initEco();

  function initEco() {
    var mode = null, paths = {}, nodesEl = {}, flow = null, playing = !LX.reduced(), idx = 0, timer = 0, waiting = false;
    var playBtn = $("#eco-play"), dec = $("#eco-decision"), stEl = $("#eo-status"), stages = $$("#eo-stages li");
    function build() {
      var m = innerWidth < 760 ? "tall" : "wide"; if (m === mode) return; mode = m;
      var L = LAY[m]; svg.setAttribute("viewBox", L.vb); svg.innerHTML = ""; paths = {}; nodesEl = {};
      var gE = el("g", { class: "eco-edges" }), gN = el("g", { class: "eco-nodes" });
      EDGES.forEach(function (e) {
        var a = L.p[e[0]], b = L.p[e[1]], d;
        if (e[0] === "plan" && e[1] === "wh" && m === "wide") d = "M" + a[0] + " " + (a[1] + 23) + " C " + a[0] + " 150, " + b[0] + " 150, " + b[0] + " " + (b[1] + 23);
        else d = "M" + a[0] + " " + a[1] + " L " + b[0] + " " + b[1];
        var dim = e[1] === "mgmt" || e[0] === "mgmt";
        var p = el("path", { d: d, class: "eco-e" + (dim ? " soft" : ""), "data-e": e[0] + ">" + e[1] });
        gE.appendChild(p); paths[e[0] + ">" + e[1]] = p;
      });
      Object.keys(NODES).forEach(function (k, i) {
        var c = L.p[k], n = NODES[k], w = L.w, h = L.h;
        var a = el("a", { href: BASE + n.h, class: "eco-n", "data-n": k, "aria-label": n.l + " — " + n.d });
        a.style.setProperty("--d", (i * 60) + "ms");
        a.appendChild(el("rect", { x: c[0] - w / 2, y: c[1] - h / 2, width: w, height: h, rx: 14 }));
        a.appendChild(el("circle", { cx: c[0] + w / 2 - 14, cy: c[1], r: 4, class: "eco-dot" }));
        var t = el("text", { x: c[0] + 4, y: c[1] + 5, "text-anchor": "middle" }); t.textContent = n.l; a.appendChild(t);
        a.addEventListener("pointerenter", function () { showTip(k, a); });
        a.addEventListener("focus", function () { showTip(k, a); });
        a.addEventListener("pointerleave", hideTip); a.addEventListener("blur", hideTip);
        gN.appendChild(a); nodesEl[k] = a;
      });
      svg.appendChild(gE); svg.appendChild(gN);
      if (flow) flow.stop();
      flow = LX.flow(svg, { color: "#E8C892", r: 5 });
      flow.loop(Object.keys(paths).map(function (k) { return paths[k]; }), 1300);
      if (LX.reduced()) setState(SCRIPT.length - 1, true);
      // entrance: nodes assemble from the centre, edges draw
      LX.motion(function (g) {
        var cx = m === "wide" ? 326 : 180, cy = m === "wide" ? 235 : 270;
        Object.keys(nodesEl).forEach(function (k, i) { var c = L.p[k]; g.from(nodesEl[k], { x: cx - c[0], y: cy - c[1], scale: .4, opacity: 0, transformOrigin: "50% 50%", duration: 1.1, delay: .15 + i * .06, ease: "expo.out" }); });
        $$(".eco-e", svg).forEach(function (p, i) { var len = p.getTotalLength(); g.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.2, delay: .6 + i * .04, ease: "power2.inOut", onComplete: function () { p.style.strokeDasharray = ""; } }); });
      });
    }
    function el(n, a) { var e = doc.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }
    function showTip(k, a) {
      var r = a.getBoundingClientRect(), R = eco.querySelector(".eco-stage").getBoundingClientRect();
      tip.innerHTML = "<b>" + NODES[k].l + "</b><span>" + NODES[k].d + "</span><em>ورود ←</em>"; tip.hidden = false;
      tip.style.left = Math.max(8, Math.min(R.width - 228, r.left - R.left + r.width / 2 - 110)) + "px";
      tip.style.top = (r.bottom - R.top + 8) + "px";
      Object.keys(paths).forEach(function (e) { paths[e].classList.toggle("hl", e.split(">").indexOf(k) > -1); });
    }
    function hideTip() { tip.hidden = true; Object.keys(paths).forEach(function (e) { paths[e].classList.remove("hl"); }); }
    function setState(i, instant) {
      var s = SCRIPT[i], ends = s.e.split(">");
      stEl.textContent = s.s; stEl.className = s.warn ? "warn" : s.ok ? "ok" : "";
      stages.forEach(function (li, k) { li.classList.toggle("done", k < s.st || (s.ok && k === s.st)); li.classList.toggle("cur", k === s.st && !s.ok); });
      Object.keys(nodesEl).forEach(function (k) { nodesEl[k].classList.toggle("act", ends.indexOf(k) > -1); });
      Object.keys(paths).forEach(function (e) { paths[e].classList.toggle("run", e === s.e || e === s.e.split(">").reverse().join(">")); });
      if (instant) return;
    }
    function step() {
      if (!playing || waiting) return;
      var s = SCRIPT[idx]; setState(idx);
      var pth = paths[s.e], rev = false; if (!pth) { pth = paths[s.e.split(">").reverse().join(">")]; rev = true; }
      flow.send(pth, { reverse: rev, dur: 1150, color: s.warn ? "#E8BE6E" : s.ok ? "#6FCFA2" : "#E8C892", r: 6, onDone: function () {
        if (s.decide) { waiting = true; dec.hidden = false; LX.motion(function (g) { g.from(dec, { y: 18, scale: .96, opacity: 0, duration: .5, ease: "back.out(1.6)" }); });
          timer = setTimeout(function () { resolve("auto"); }, 5200); return; }
        idx = (idx + 1) % SCRIPT.length; timer = setTimeout(step, idx === 0 ? 2200 : 420);
      } });
    }
    function resolve(how) {
      if (!waiting) return; clearTimeout(timer); waiting = false; dec.hidden = true;
      if (how === "no") { stEl.textContent = "پیشنهاد رد شد — برنامه بدون تغییر (نمایشی)"; idx = SCRIPT.length - 1; }
      else { stEl.textContent = how === "auto" ? "نمایش خودکار: مدیر تأیید کرد" : "تأیید مدیر ثبت شد (نمایشی)"; idx = idx + 1; }
      timer = setTimeout(step, 900);
    }
    dec.addEventListener("click", function (e) { var b = e.target.closest("[data-dec]"); if (b) resolve(b.getAttribute("data-dec")); });
    function setPlay(on) { playing = on; playBtn.setAttribute("aria-pressed", String(!on)); playBtn.textContent = on ? "توقف جریان" : "پخش جریان"; clearTimeout(timer); if (on && !waiting) step(); }
    playBtn.addEventListener("click", function () { setPlay(!playing); });
    build();
    addEventListener("resize", function () { clearTimeout(build.t); build.t = setTimeout(build, 200); });
    LX.onVisible(eco, function (v) { if (!v) clearTimeout(timer); else if (playing && !waiting) { clearTimeout(timer); timer = setTimeout(step, 300); } });
    setPlay(playing);
    if (!playing) { playBtn.textContent = "پخش جریان"; playBtn.setAttribute("aria-pressed", "true"); }
    // hero 3D (lazy)
    var stage = $(".eco-stage", eco);
    if (!LX.reduced()) {
      var started = false;
      LX.onVisible(stage, function (v) { if (v && !started) { started = true; var go = function () { hero3D(stage); }; if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 400); } });
    }
    // headline words
    LX.words($("#hero-title"), { stagger: .08 });
    LX.motion(function (g) {
      g.from(".hero-copy .lead, .hero-copy .eyebrow", { y: 26, opacity: 0, duration: 1, delay: .5, stagger: .12 });
      g.from(".hero-cta .btn", { y: 20, opacity: 0, scale: .94, duration: .8, delay: .8, stagger: .08, ease: "back.out(1.4)" });
      g.from(".eco-hud > *", { y: 30, opacity: 0, duration: .9, delay: 1.2, stagger: .1 });
      // hero exits with depth on scroll
      g.to(".hero-copy", { yPercent: -18, opacity: .2, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
      g.to(".eco", { yPercent: -8, scale: .94, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
    });
  }

  /* --- pointer-reactive Three.js ecosystem constellation behind the map --- */
  function hero3D(host) {
    LX.three().then(function (THREE) {
      var cv = doc.createElement("canvas"); cv.className = "eco-3d"; cv.setAttribute("aria-hidden", "true"); host.insertBefore(cv, host.firstChild);
      var r;
      try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: "low-power" }); } catch (e) { cv.remove(); return; }
      r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 50); cam.position.set(0, 0, 6.2);
      var group = new THREE.Group(); scene.add(group);
      var N = innerWidth < 760 ? 70 : 130, pts = [], pos = new Float32Array(N * 3);
      for (var i = 0; i < N; i++) { var y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i, s = 2.1 + (i % 5) * .05;
        var v = new THREE.Vector3(Math.cos(th) * rad * s, y * s, Math.sin(th) * rad * s); pts.push(v); pos.set([v.x, v.y, v.z], i * 3); }
      var pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      group.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xD9B98A, size: .05, transparent: true, opacity: .9 })));
      var lp = [];
      for (var a = 0; a < N; a++) for (var b = a + 1; b < N; b++) if (pts[a].distanceTo(pts[b]) < .78) lp.push(pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z);
      var lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
      group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xBD9055, transparent: true, opacity: .18 })));
      var core = new THREE.Mesh(new THREE.IcosahedronGeometry(.62, 1), new THREE.MeshBasicMaterial({ color: 0xBD9055, wireframe: true, transparent: true, opacity: .35 }));
      group.add(core);
      var tx = 0, ty = 0, vis = true, rafId = 0;
      host.addEventListener("pointermove", function (e) { var R = host.getBoundingClientRect(); tx = ((e.clientX - R.left) / R.width - .5); ty = ((e.clientY - R.top) / R.height - .5); });
      host.addEventListener("pointerleave", function () { tx = ty = 0; });
      function size() { var w = host.clientWidth, h = host.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      size(); addEventListener("resize", size);
      var t0 = performance.now();
      function frame(t) {
        rafId = 0; if (!vis || doc.hidden || LX.reduced()) return;
        var k = (t - t0) / 1000;
        group.rotation.y += ((tx * .9 + k * .08) - group.rotation.y) * .05;
        group.rotation.x += ((ty * .6) - group.rotation.x) * .05;
        core.rotation.y = -k * .4; core.scale.setScalar(1 + Math.sin(k * 1.6) * .04);
        r.render(scene, cam); rafId = requestAnimationFrame(frame);
      }
      LX.onVisible(host, function (v) { vis = v; if (v && !rafId) rafId = requestAnimationFrame(frame); });
      doc.addEventListener("visibilitychange", function () { if (!doc.hidden && vis && !rafId) rafId = requestAnimationFrame(frame); });
      cv.style.opacity = 0; requestAnimationFrame(function () { cv.style.transition = "opacity 1.2s"; cv.style.opacity = 1; });
      rafId = requestAnimationFrame(frame);
    }).catch(function () {});
  }

  /* ================= STORY: sticky stage with scrubbed morph ================= */
  var box = $("#story-box"), ss = $("#ss");
  if (box && ss) {
    var fill = $("#ss-fill"), kEls = $$(".ss-k b", ss);
    var setStep = LX.stickySteps(box, function (i) {
      ss.setAttribute("data-s", i);
      if (i === 2) kEls.forEach(function (b) { if (!b.__c) { b.__c = 1; var v = +b.getAttribute("data-k"); var suf = b.textContent.indexOf("٪") > -1 ? "٪" : ""; b.setAttribute("data-count", v); b.setAttribute("data-suffix", suf); LX.countUp(b); } });
    });
    LX.progress(box, function (p) { if (fill) fill.style.transform = "scaleY(" + Math.min(1, Math.max(0, (p - .12) / .76)) + ")"; });
    // scrubbed choreography: fragments drift → collapse into core → become dashboard → decision → AEIS ring
    LX.motion(function (g) {
      if (innerWidth <= 960) return;
      g.fromTo(ss, { "--drift": 0 }, { "--drift": 1, ease: "none", scrollTrigger: { trigger: box, start: "top bottom", end: "bottom top", scrub: .8 } });
      g.fromTo(ss, { rotateX: 8, scale: .96 }, { rotateX: 0, scale: 1, ease: "none", scrollTrigger: { trigger: box, start: "top 90%", end: "top 30%", scrub: .8 } });
      g.fromTo(".ss-aeis svg", { rotate: -120 }, { rotate: 60, ease: "none", scrollTrigger: { trigger: box, start: "60% bottom", end: "bottom top", scrub: 1 } });
    });
  }

  /* ================= PATH OF AN ORDER: pinned, morphing real mockups ================= */
  var STEPS = [
    { t: "سفارش", s: "یک کد ردیابی یکتا، از پیش‌فاکتور تا تحویل", m: "سفارش‌ها", st: "live", img: "orders", alt: "فهرست سفارش‌ها در LignoX" },
    { t: "مهندسی محصول", s: "BOM و مسیر تولید هر محصول", m: "مهندسی محصول", st: "live", img: "bom", alt: "BOM محصول در LignoX" },
    { t: "برنامه‌ریزی", s: "تاریخ تحویل از روی ظرفیت واقعی ایستگاه‌ها", m: "PLAN", st: "live", img: "aps", alt: "برنامه‌ریزی ظرفیت APS در LignoX" },
    { t: "مواد", s: "کسری، پیش از آنکه به ایستگاه برسد", m: "MRP", st: "live", img: "mrp", alt: "نیازمندی مواد MRP در LignoX" },
    { t: "ایستگاه‌ها", s: "صف، شروع، توقف و پایان کار", m: "FLOW", st: "live", img: "mes", alt: "صف تولید ایستگاه در LignoX" },
    { t: "انبار و تحویل", s: "محصول تکمیل‌شده، برچسب و تحویل", m: "انبار", st: "live", img: "finished-goods", alt: "انبار محصول تکمیل‌شده در LignoX" },
    { t: "تصمیم", s: "داشبورد، شاخص‌ها و هشدارها", m: "VISION", st: "live", img: "dashboard", alt: "داشبورد مدیریتی LignoX" }
  ];
  var track = $("#path-track");
  if (track) {
    var nodesOl = $("#pr-nodes"), now = $("#path-now"), imgs = $("#pf-imgs"), rail = $("#path-rail"), ROOT = (window.LX && LX.chrome) ? LX.chrome.root : "../";
    nodesOl.innerHTML = STEPS.map(function (s, i) { return '<li><button type="button" data-i="' + i + '"><span class="pn-dot" aria-hidden="true"></span><b>' + s.t + '</b></button></li>'; }).join("");
    imgs.innerHTML = STEPS.map(function (s, i) {
      return '<img class="pf-img" data-i="' + i + '" src="' + ROOT + "assets/app/" + s.img + '-800.webp" srcset="' + ROOT + "assets/app/" + s.img + "-800.webp 800w, " + ROOT + "assets/app/" + s.img + '.webp 1600w" sizes="(max-width:960px) 92vw, 760px" width="1600" height="1000" alt="' + s.alt + ' (داده نمایشی)" loading="' + (i < 2 ? "eager" : "lazy") + '" decoding="async">';
    }).join("");
    var cur = -1;
    function show(i) {
      if (i === cur) return; cur = i;
      var s = STEPS[i];
      now.innerHTML = '<span class="pn-n mono">' + String(i + 1).padStart(2, "0") + " / 07</span><h3>" + s.t + "</h3><p>" + s.s + '</p><p class="pn-m"><span lang="en">' + s.m + '</span> <span class="st st-' + s.st + '">فعال</span></p>';
      $$("button", nodesOl).forEach(function (b, k) { b.classList.toggle("on", k <= i); b.setAttribute("aria-current", k === i ? "step" : "false"); });
      if (!pinned) $$(".pf-img", imgs).forEach(function (im, k) { im.classList.toggle("on", k === i); });
      LX.motion(function (g) { g.fromTo(now.children, { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .05, overwrite: true }); });
    }
    var pinned = false, stRef = null;
    LX.pin($(".path-pin"), {
      steps: STEPS.length, endPer: innerWidth <= 960 ? 55 : 80,
      build: function (tl) {
        pinned = true; imgs.classList.add("is-pinned");
        var ims = $$(".pf-img", imgs);
        ims.forEach(function (im, k) {
          if (k === 0) tl.set(im, { opacity: 1 }, 0);
          else tl.fromTo(im, { opacity: 0, yPercent: 30, rotateX: -16, scale: .9 }, { opacity: 1, yPercent: 0, rotateX: 0, scale: 1, duration: .42, ease: "power2.out" }, k - .42);
          if (k < ims.length - 1) tl.to(im, { yPercent: -14, scale: .88, opacity: 0, rotateX: 10, duration: .42, ease: "power2.in" }, k - .42);
        });
        tl.to({}, { duration: .5 }, ims.length - 1);
        tl.fromTo(rail, { "--p": 0 }, { "--p": 1, duration: ims.length - 1 }, 0);
      },
      onStep: function (i) { show(i); if (!pinned) rail.style.setProperty("--p", i / (STEPS.length - 1)); }
    }).then(function (st) { stRef = st; });
    nodesOl.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return; var i = +b.getAttribute("data-i");
      if (stRef) { var y = stRef.start + (stRef.end - stRef.start) * ((i + .5) / STEPS.length); if (LX.lenis) LX.lenis.scrollTo(y); else scrollTo({ top: y, behavior: LX.reduced() ? "auto" : "smooth" }); }
      else { show(i); rail.style.setProperty("--p", i / (STEPS.length - 1)); }
    });
    if (cur < 0) show(0);
  }

  /* ================= SIMULATOR ================= */
  var simRoot = $("#sim-root");
  if (simRoot && window.LXSim) {
    var mounted = false;
    LX.onVisible(simRoot, function (v) { if (v && !mounted) { mounted = true; LXSim.mount(simRoot); LX.motion(function (g) { g.from(".sim-k", { y: 30, opacity: 0, stagger: .07, duration: .6 }); g.from(".sim-tbl tbody tr", { x: -40, opacity: 0, stagger: .06, duration: .5, delay: .2 }); }); } }, { rootMargin: "300px 0px" });
  }

  /* ================= AGENTS: live replay ================= */
  var ag = $("#agchat");
  if (ag) {
    var played = false;
    function playAgent() {
      if (played) return; played = true;
      var steps = $$("#ac-steps li", ag), rows = $$(".ac-tbl tbody tr", ag);
      if (LX.reduced()) { ag.classList.add("done"); steps.forEach(function (s) { s.classList.add("ok"); }); return; }
      ag.classList.add("run");
      steps.forEach(function (s, i) { setTimeout(function () { s.classList.add("cur"); setTimeout(function () { s.classList.remove("cur"); s.classList.add("ok"); }, 520); }, 400 + i * 620); });
      setTimeout(function () {
        ag.classList.add("done");
        LX.motion(function (g) {
          g.from(".ac-tbl", { scaleY: .2, transformOrigin: "top", opacity: 0, duration: .5 });
          g.from(rows, { x: -50, opacity: 0, stagger: .14, duration: .5, delay: .2 });
          g.from(".ac-act", { y: 30, opacity: 0, scale: .95, duration: .6, delay: .8, ease: "back.out(1.6)" });
        });
      }, 400 + steps.length * 620 + 200);
    }
    LX.onVisible(ag, function (v) { if (v) playAgent(); }, { threshold: .45 });
  }

  /* ================= misc choreography ================= */
  LX.motion(function (g) {
    g.from(".reg .kpi", { y: 40, opacity: 0, rotateX: -30, stagger: .1, duration: .8, scrollTrigger: { trigger: ".reg", start: "top 85%" } });
    g.from(".eng-list li", { x: -30, opacity: 0, stagger: .08, duration: .6, scrollTrigger: { trigger: ".eng-list", start: "top 85%" } });
    g.fromTo(".eng-frame img", { scale: 1.18 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".eng-frame", start: "top bottom", end: "bottom 40%", scrub: true } });
    g.from(".path-card", { y: 80, rotate: function (i) { return i ? -2.5 : 2.5; }, opacity: 0, stagger: .15, duration: 1, scrollTrigger: { trigger: ".paths-grid", start: "top 80%" } });
    g.from(".pc-journey i", { scaleX: 0, transformOrigin: "right center", stagger: .1, duration: .5, scrollTrigger: { trigger: ".paths-grid", start: "top 70%" } });
    g.fromTo(".pc-ring", { strokeDasharray: "0 289" }, { strokeDasharray: "190 289", duration: 1.6, ease: "power2.out", scrollTrigger: { trigger: ".paths-grid", start: "top 70%" } });
    g.from(".ag-list li", { x: 40, opacity: 0, stagger: .1, duration: .6, scrollTrigger: { trigger: ".ag-list", start: "top 85%" } });
    $$(".sec-head h2, .path-head h2").forEach(function (h) { LX.words(h, { scroll: true, stagger: .05 }); });
  });
})();
