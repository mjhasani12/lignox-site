/* LignoX FX: WebGL data-wave field, intro curtain, cursor, dissolving orbs. ES module, progressive. */
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = matchMedia("(max-width: 680px)").matches;
/* Ambient background runs even with OS "reduce motion" (common default on Windows laptops), but slower and without cursor/intro effects. ?motion=off disables it. */
const motionOff = /[?&]motion=off/.test(location.search);
const calm = reduced ? 0.4 : 1;
if (reduced) document.documentElement.classList.add("lx-calm");
const fine = matchMedia("(pointer: fine)").matches;
const root = document.documentElement;

/* intro curtain: once per session */
if (!reduced && !sessionStorage.getItem("lx-intro")) {
  sessionStorage.setItem("lx-intro", "1");
  const c = document.createElement("div");
  c.className = "lx-intro"; c.setAttribute("aria-hidden", "true");
  c.innerHTML = '<div class="lx-intro-core"><img src="/assets/p7/logo-lignox.webp" alt="" width="190" height="61"><i></i><small dir="ltr">INITIALISING FACTORY INTELLIGENCE</small></div>';
  document.body.append(c);
  requestAnimationFrame(() => c.classList.add("is-run"));
  setTimeout(() => c.classList.add("is-out"), 1500);
  setTimeout(() => c.remove(), 2400);
}

/* dissolving aurora orbs (all devices, cheap CSS) */
if (!motionOff) {
  const orbs = document.createElement("div");
  orbs.className = "lx-orbs"; orbs.setAttribute("aria-hidden", "true");
  orbs.innerHTML = "<i></i><i></i><i></i><i></i>";
  document.body.prepend(orbs);
  let ticking = false;
  addEventListener("scroll", () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const max = root.scrollHeight - innerHeight;
      root.style.setProperty("--lx-scroll", max > 0 ? (scrollY / max).toFixed(3) : 0);
    });
  }, { passive: true });
}

/* custom cursor */
if (!reduced && fine) {
  const dot = document.createElement("div"), ring = document.createElement("div");
  dot.className = "lx-cursor-dot"; ring.className = "lx-cursor-ring";
  dot.setAttribute("aria-hidden", "true"); ring.setAttribute("aria-hidden", "true");
  document.body.append(dot, ring);
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, shown = false;
  addEventListener("pointermove", e => {
    x = e.clientX; y = e.clientY;
    if (!shown) { shown = true; root.classList.add("lx-has-cursor"); }
    const t = e.target.closest && e.target.closest("a, button, [role=button], input, select, textarea, label");
    ring.classList.toggle("is-hover", !!t);
  }, { passive: true });
  document.addEventListener("pointerleave", () => root.classList.remove("lx-has-cursor"));
  document.addEventListener("pointerenter", () => shown && root.classList.add("lx-has-cursor"));
  addEventListener("pointerdown", () => ring.classList.add("is-down"));
  addEventListener("pointerup", () => ring.classList.remove("is-down"));
  (function loop() {
    rx += (x - rx) * .18; ry += (y - ry) * .18;
    dot.style.transform = `translate3d(${x}px,${y}px,0)`;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    requestAnimationFrame(loop);
  })();
}

/* WebGL data-wave field (desktop/tablet; replaces 2D canvas) */
if (!motionOff && !small && !navigator.connection?.saveData) {
  try {
    const THREE = await import("/assets/vendor/three/three.module.min.js");
    const canvas = document.createElement("canvas");
    canvas.className = "lx-wave"; canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);
    document.querySelector(".lx-ambient")?.remove();
    root.classList.add("lx-webgl");
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 200);
    camera.position.set(0, 7, 26); camera.lookAt(0, 0, 0);
    const COLS = 150, ROWS = 70, SP = .55;
    const pos = new Float32Array(COLS * ROWS * 3);
    let k = 0;
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) { pos[k++] = (i - COLS / 2) * SP; pos[k++] = 0; pos[k++] = (j - ROWS / 2) * SP; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const gold = () => new THREE.Color(getComputedStyle(root).getPropertyValue("--lx-gold").trim() || "#e4b974");
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uMouse: { value: new THREE.Vector2(0, 0) }, uScroll: { value: 0 }, uColor: { value: gold() }, uAlpha: { value: root.dataset.lxTheme === "light" ? .55 : 1 } },
      vertexShader: `
        uniform float uT; uniform vec2 uMouse; uniform float uScroll;
        varying float vA;
        void main(){
          vec3 p = position;
          float w = sin(p.x*.32 + uT*.9) * .9 + cos(p.z*.42 + uT*.7) * .7 + sin((p.x+p.z)*.18 + uT*.5 + uScroll*6.) * .8;
          float d = distance(p.xz, uMouse*vec2(40.,18.));
          w += exp(-d*d*.02) * 2.2 * sin(uT*2.5 - d*.6);
          p.y = w;
          vec4 mv = modelViewMatrix * vec4(p,1.);
          gl_PointSize = (2.2 + w*.5) * (26. / -mv.z);
          vA = smoothstep(-2.2, 2.8, w) * smoothstep(60., 12., -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uAlpha; varying float vA;
        void main(){ vec2 c = gl_PointCoord - .5; float r = length(c); if (r > .5) discard;
          gl_FragColor = vec4(uColor, (1. - r*2.) * vA * .85 * uAlpha); }`
    });
    const pts = new THREE.Points(geo, mat);
    pts.rotation.x = -.08;
    scene.add(pts);
    const mouse = new THREE.Vector2(), target = new THREE.Vector2();
    addEventListener("pointermove", e => { target.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5); }, { passive: true });
    function size() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
    size(); addEventListener("resize", size);
    new MutationObserver(() => { mat.uniforms.uColor.value = gold(); mat.uniforms.uAlpha.value = root.dataset.lxTheme === "light" ? .55 : 1; }).observe(root, { attributes: true, attributeFilter: ["data-lx-theme"] });
    let run = true;
    document.addEventListener("visibilitychange", () => { run = !document.hidden; if (run) requestAnimationFrame(tick); });
    const t0 = performance.now();
    function tick(now) {
      if (!run) return;
      mouse.lerp(target, .06);
      mat.uniforms.uT.value = (now - t0) / 1000 * calm;
      mat.uniforms.uMouse.value.copy(mouse);
      const max = root.scrollHeight - innerHeight;
      const s = max > 0 ? scrollY / max : 0;
      mat.uniforms.uScroll.value = s;
      camera.position.y = 7 - s * 3; camera.position.x = mouse.x * 3; camera.lookAt(0, 0, -s * 8);
      renderer.render(scene, camera);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  } catch (e) { /* keep 2D fallback */ }
}

/* animated gradient borders on key surfaces */
for (const el of document.querySelectorAll(".lx-command-window, .lx-architecture, .lx-journey-board, .lx-mini-console, .lx-assessment-map, .lx-video-frame, .try-box, .lx-route-plate")) el.classList.add("lx-beam");

/* ===== Neural network layer: AI + production + technology ===== */
if (!motionOff) {
  const cv = document.createElement("canvas");
  cv.className = "lx-neural"; cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv);
  const ctx = cv.getContext("2d");
  const DPR = Math.min(devicePixelRatio || 1, small ? 1.25 : 1.6);
  let W = 0, H = 0, nodes = [], edges = [], pulses = [];
  const COUNT = small ? 34 : innerWidth > 1600 ? 96 : 76;
  function build() {
    W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    nodes = [];
    const layers = small ? 4 : 7;
    for (let i = 0; i < COUNT; i++) {
      const L = i % layers;
      nodes.push({
        bx: (L + .5) / layers * W + (Math.random() - .5) * W / layers * .8,
        by: Math.random() * H, x: 0, y: 0,
        ph: Math.random() * 6.28, sp: .2 + Math.random() * .5,
        r: 1 + Math.random() * 1.8, fire: 0, L, hub: Math.random() < .12
      });
    }
    edges = [];
    const maxD = small ? 170 : 210;
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j];
      if (Math.abs(a.L - b.L) !== 1) continue;
      const d = Math.hypot(a.bx - b.bx, a.by - b.by);
      if (d < maxD) edges.push([i, j, d]);
    }
  }
  build();
  addEventListener("resize", () => { clearTimeout(build.t); build.t = setTimeout(build, 200); });
  let mx = -1e4, my = -1e4;
  addEventListener("pointermove", e => { mx = e.clientX; my = e.clientY; }, { passive: true });
  let run = true, last = 0;
  document.addEventListener("visibilitychange", () => { run = !document.hidden; if (run) requestAnimationFrame(frame); });
  function spawn() {
    if (!edges.length) return;
    const e = edges[(Math.random() * edges.length) | 0];
    const fwd = nodes[e[0]].L < nodes[e[1]].L;
    pulses.push({ a: fwd ? e[0] : e[1], b: fwd ? e[1] : e[0], t: 0, v: .006 + Math.random() * .012 });
  }
  function frame(now) {
    if (!run) return;
    if (small && now - last < 32) { requestAnimationFrame(frame); return; }
    last = now;
    const t = now / 1000 * calm, sy = scrollY * .06;
    ctx.clearRect(0, 0, W, H);
    for (const n of nodes) {
      n.x = n.bx + Math.sin(t * n.sp + n.ph) * 14;
      n.y = ((n.by - sy + Math.cos(t * n.sp * .8 + n.ph) * 12) % H + H) % H;
      const dm = Math.hypot(n.x - mx, n.y - my);
      if (dm < 140) n.fire = Math.max(n.fire, 1 - dm / 140);
      n.fire *= .955;
    }
    ctx.lineWidth = 1;
    for (const [i, j, d] of edges) {
      const a = nodes[i], b = nodes[j];
      if (Math.abs(a.y - b.y) > H * .5) continue;
      const k = .13 + (a.fire + b.fire) * .35;
      ctx.strokeStyle = `rgba(228,185,116,${k * (1 - d / 260)})`;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    if (pulses.length < (small ? 10 : 28) && Math.random() < .35 * calm) spawn();
    for (let p = pulses.length - 1; p >= 0; p--) {
      const q = pulses[p], a = nodes[q.a], b = nodes[q.b];
      q.t += q.v * calm;
      if (q.t >= 1 || Math.abs(a.y - b.y) > H * .5) {
        b.fire = Math.min(1, b.fire + .7);
        pulses.splice(p, 1);
        if (Math.random() < .55) {
          const nx = edges.filter(e => (e[0] === q.b || e[1] === q.b) && Math.max(nodes[e[0]].L, nodes[e[1]].L) > b.L);
          if (nx.length) { const e = nx[(Math.random() * nx.length) | 0]; pulses.push({ a: q.b, b: e[0] === q.b ? e[1] : e[0], t: 0, v: q.v }); }
        }
        continue;
      }
      const x = a.x + (b.x - a.x) * q.t, y = a.y + (b.y - a.y) * q.t;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 7);
      g.addColorStop(0, "rgba(255,240,205,.95)"); g.addColorStop(.4, "rgba(228,185,116,.5)"); g.addColorStop(1, "rgba(228,185,116,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.283); ctx.fill();
    }
    for (const n of nodes) {
      const a = .25 + n.fire * .75;
      if (n.hub || n.fire > .2) {
        ctx.strokeStyle = `rgba(228,185,116,${.18 + n.fire * .5})`;
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 4 + n.fire * 6, 0, 6.283); ctx.stroke();
      }
      ctx.fillStyle = `rgba(${n.fire > .3 ? "255,236,200" : "228,185,116"},${a})`;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r + n.fire * 1.5, 0, 6.283); ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* drifting industrial / tech glyphs that dissolve in and out */
  const G = {
    gear: '<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/><path d="M10.3 2h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9L2 13.7v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8z"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    arm: '<path d="M4 21h9M8.5 21v-3"/><circle cx="8.5" cy="16" r="2"/><path d="M9.8 14.5 15 8.5"/><circle cx="16" cy="7.5" r="1.6"/><path d="M17 6.3 20 4M17.2 8.6 20.5 9.5"/>',
    blade: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3l2 3M21 12l-3 2M12 21l-2-3M3 12l3-2M18.4 5.6l-.6 3.4M18.4 18.4l-3.4-.6M5.6 18.4l.6-3.4M5.6 5.6l3.4.6"/>',
    brain: '<path d="M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 1 5 3 3 0 0 0 4 3h1V3z"/><path d="M15 3a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-1 5 3 3 0 0 1-4 3h-1V3z"/><path d="M7 9h3M14 13h3M7 14h3"/>',
    circuit: '<path d="M2 12h5l3-5h5l2 3h5"/><path d="M7 12l3 5h6"/><circle cx="2" cy="12" r="1"/><circle cx="22" cy="10" r="1"/><circle cx="16" cy="17" r="1"/>',
    cube: '<path d="M12 2 21 7v10l-9 5-9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>',
    conveyor: '<rect x="2" y="14" width="20" height="5" rx="2.5"/><circle cx="5" cy="16.5" r="1"/><circle cx="12" cy="16.5" r="1"/><circle cx="19" cy="16.5" r="1"/><rect x="5" y="8" width="5" height="5"/><rect x="13" y="9" width="4" height="4"/>'
  };
  const box = document.createElement("div");
  box.className = "lx-glyphs"; box.setAttribute("aria-hidden", "true");
  const names = Object.keys(G), count = small ? 6 : 12;
  for (let i = 0; i < count; i++) {
    const n = names[i % names.length];
    const el = document.createElement("i");
    el.className = "lx-glyph" + (n === "gear" || n === "blade" ? " is-spin" : "");
    el.style.cssText = `--x:${(i * 37 + 7) % 92}vw;--y:${(i * 53 + 11) % 88}vh;--s:${small ? 38 : 44 + (i * 13) % 56}px;--d:${14 + (i * 7) % 12}s;--dl:${-(i * 2.3)}s`;
    el.innerHTML = `<svg viewBox="0 0 24 24">${G[n]}</svg>`;
    box.append(el);
  }
  document.body.prepend(box);
}
