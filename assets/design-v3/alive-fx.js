/* LignoX FX: WebGL data-wave field, intro curtain, cursor, dissolving orbs. ES module, progressive. */
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = matchMedia("(max-width: 680px)").matches;
const fine = matchMedia("(pointer: fine)").matches;
const root = document.documentElement;

/* intro curtain: once per session */
if (!reduced && !sessionStorage.getItem("lx-intro")) {
  sessionStorage.setItem("lx-intro", "1");
  const c = document.createElement("div");
  c.className = "lx-intro"; c.setAttribute("aria-hidden", "true");
  c.innerHTML = '<div class="lx-intro-core"><img src="/assets/p7/logo-white.webp" alt="" width="180" height="61"><i></i><small dir="ltr">INITIALISING FACTORY INTELLIGENCE</small></div>';
  document.body.append(c);
  requestAnimationFrame(() => c.classList.add("is-run"));
  setTimeout(() => c.classList.add("is-out"), 1500);
  setTimeout(() => c.remove(), 2400);
}

/* dissolving aurora orbs (all devices, cheap CSS) */
if (!reduced) {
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
if (!reduced && !small && !navigator.connection?.saveData) {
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
      mat.uniforms.uT.value = (now - t0) / 1000;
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
