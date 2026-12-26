/* LignoX 360 – the LignoX mascot reads each question aloud (pre-recorded with the open-source Piper TTS,
   voice fa_IR-amir-medium). Answers are always chosen by tapping an option; nothing is recorded.
   One control turns the voice on or off at any step; the choice is remembered on this device. */
(() => {
  "use strict";
  const view = document.getElementById("view"); if (!view) return;
  const EN = (document.documentElement.lang || "").toLowerCase().startsWith("en");
  const T = EN ? { on: "Voice on", off: "Voice off", play: "Play question", mute: "Mute the advisor", unmute: "Play the advisor's voice", name: "LignoX advisor" }
               : { on: "صدا روشن", off: "صدا خاموش", play: "پخش سؤال", mute: "قطع صدای مشاور", unmute: "پخش صدای مشاور", name: "مشاور لیگنواکس" };
  const BASE = "/assets/v2/360/voice/" + (EN ? "en" : "fa") + "/", IMG = "/assets/img/mascot/", SK = "lx360.sound";
  let soundOn = localStorage.getItem(SK) !== "off";
  let lines = {}; fetch(BASE + "manifest.json").then(r => r.json()).then(j => { lines = j.lines || {}; }).catch(() => {});

  /* ---------- audio + lip sync ---------- */
  const audio = new Audio(); audio.preload = "auto";
  let actx = null, an = null, buf = null, routed = false;
  function unlock() { // only ever called inside a user gesture, so the context starts running
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      if (!routed && actx.state === "running") { const src = actx.createMediaElementSource(audio); an = actx.createAnalyser(); an.fftSize = 512; buf = new Uint8Array(an.fftSize); src.connect(an); an.connect(actx.destination); routed = true; }
    } catch (e) { /* plays without analysis; the mouth uses a soft synthetic rhythm */ }
  }
  document.addEventListener("pointerdown", unlock, { capture: true, passive: true });
  document.addEventListener("keydown", unlock, { capture: true });
  const level = () => {
    if (!speaking) return 0;
    if (an && actx && actx.state === "running") { an.getByteTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; } return Math.min(1, Math.sqrt(s / buf.length) * 5.5); }
    const t = performance.now() / 1000; return Math.max(0, .45 + .35 * Math.sin(t * 17) * Math.sin(t * 5.3));
  };

  let speaking = false, blocked = false, words = [], token = 0;
  function say(key) {
    const my = ++token;
    return new Promise(res => {
      audio.pause(); speaking = false;
      let done = false; const end = ok => { if (done) return; done = true; if (my === token) { speaking = false; words.forEach(w => w.classList.add("on")); paint(); } res(ok); };
      audio.onended = () => end(true); audio.onerror = () => end(false);
      audio.src = BASE + key + ".mp3";
      const p = audio.play();
      speaking = true; blocked = false; paint();
      if (p && p.catch) p.catch(() => { blocked = true; end(false); });
      setTimeout(() => end(false), 40000);
    });
  }
  function hush() { token++; audio.pause(); speaking = false; words.forEach(w => w.classList.add("on")); paint(); }

  /* ---------- mascot markup ---------- */
  const faceSVG = `<svg class="nx-face" viewBox="0 0 570 380" aria-hidden="true"><defs>
      <clipPath id="nxVisor"><rect x="180" y="133" width="300" height="180" rx="80" transform="rotate(-4 330 223)"/></clipPath>
      <filter id="nxGlow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <radialGradient id="nxEarG"><stop offset="0" stop-color="#FFC86A" stop-opacity=".95"/><stop offset=".55" stop-color="#FFC86A" stop-opacity=".4"/><stop offset="1" stop-color="#FFC86A" stop-opacity="0"/></radialGradient></defs>
      <circle class="nx-ear" cx="90" cy="245" r="42" fill="url(#nxEarG)" opacity=".4"/>
      <g clip-path="url(#nxVisor)"><g transform="rotate(-8 348 230)" filter="url(#nxGlow)" fill="#FFC86A" stroke="#FFC86A" stroke-linecap="round">
        <g class="nx-eye" data-x="268" data-y="227" transform="translate(268 227)"><path d="M-22 8 Q0 -24 22 8" fill="none" stroke-width="9"/></g>
        <g class="nx-eye" data-x="428" data-y="205" transform="translate(428 205)"><path d="M-22 8 Q0 -24 22 8" fill="none" stroke-width="9"/></g>
        <rect class="nx-mouth" x="325" y="264.5" width="60" height="5" rx="2.5" stroke="none"/>
      </g></g></svg>`;
  const icon = on => on
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 6 6M22 9l-6 6"/></svg>`;

  function stageHTML() {
    return `<div class="nx-stage" data-lx-skip="1">
      <button type="button" class="nx-snd" aria-pressed="${soundOn}"></button>
      <div class="nx-av" aria-hidden="true"><div class="nx-halo"></div>
        <img class="nx-body" src="${IMG}robot_body.webp" alt="" />
        <div class="nx-head"><img src="${IMG}robot_head.webp" alt="" />${faceSVG}</div>
      </div>
      <div class="nx-desk" aria-hidden="true"></div>
      <p class="nx-name">${T.name}</p>
    </div>`;
  }

  /* ---------- attach to each question ---------- */
  let card = null, el = {}, qid = null, introDone = sessionStorage.getItem("lx360.vintro") === "1";
  function paint() {
    if (!el.btn) return;
    const on = soundOn && !blocked;
    el.btn.setAttribute("aria-pressed", String(soundOn));
    el.btn.setAttribute("aria-label", soundOn ? T.mute : T.unmute);
    el.btn.innerHTML = icon(on) + `<span>${blocked && soundOn ? T.play : soundOn ? T.on : T.off}</span>`;
    el.btn.classList.toggle("is-off", !on); el.btn.classList.toggle("is-wait", blocked && soundOn);
    card.classList.toggle("nx-speaking", speaking);
  }
  function wrapWords() {
    const q = card.querySelector("#qText"); if (!q) { words = []; return; }
    const t = q.textContent; q.setAttribute("aria-label", t);
    q.innerHTML = t.split(/\s+/).filter(Boolean).map(w => `<span class="nx-w on" aria-hidden="true">${w.replace(/[<>&]/g, "")}</span>`).join(" ");
    words = [...q.querySelectorAll(".nx-w")];
  }
  async function read(again) {
    const my = qid; if (!soundOn) return;
    if (!again && !introDone) {
      introDone = true; sessionStorage.setItem("lx360.vintro", "1");
      const ok = await say("intro"); if (my !== qid || !soundOn || !ok) { if (!ok) introDone = false; return; }
    }
    words.forEach(w => w.classList.remove("on"));
    await say(qid);
  }
  function lock(on) {
    const mob = matchMedia("(max-width:760px)").matches && on;
    document.documentElement.classList.toggle("nx-lock", mob);
    if (window.lxLenis) { try { mob ? window.lxLenis.stop() : window.lxLenis.start(); } catch (e) { /* ignore */ } }
  }
  function attach(c) {
    card = c; qid = c.dataset.qid;
    if (!c.classList.contains("nx")) {
      c.classList.add("nx");
      const main = document.createElement("div"); main.className = "nx-main";
      while (c.firstChild) main.appendChild(c.firstChild);
      c.insertAdjacentHTML("afterbegin", stageHTML()); c.appendChild(main);
    }
    el = { btn: c.querySelector(".nx-snd"), head: c.querySelector(".nx-head"), ear: c.querySelector(".nx-ear"), mouth: c.querySelector(".nx-mouth"), eyes: [...c.querySelectorAll(".nx-eye")] };
    el.btn.onclick = () => {
      unlock();
      if (blocked && soundOn) { blocked = false; read(true); return; }
      soundOn = !soundOn; localStorage.setItem(SK, soundOn ? "on" : "off");
      if (soundOn) read(true); else hush();
      paint();
    };
    wrapWords(); paint(); lock(true);
    if (soundOn) read(false); else hush();
  }
  function sync() {
    const c = view.querySelector(".x-quiz[data-qid]");
    if (c && c !== card) { hush(); attach(c); }
    else if (!c && card) { hush(); card = null; el = {}; qid = null; lock(false); }
  }
  new MutationObserver(sync).observe(view, { childList: true });
  addEventListener("resize", () => { if (card) lock(true); });
  sync();

  /* ---------- face animation ---------- */
  let blinkAt = performance.now() + 2200;
  function frame(t) {
    if (el.mouth) {
      const amp = level(), open = speaking ? 4 + amp * 30 : 5;
      el.mouth.setAttribute("height", open.toFixed(1)); el.mouth.setAttribute("y", (267 - open / 2).toFixed(1));
      el.mouth.setAttribute("width", (speaking ? 56 - amp * 10 : 60).toFixed(1)); el.mouth.setAttribute("x", (speaking ? 327 + amp * 5 : 325).toFixed(1));
      let sy = 1; if (t > blinkAt) { const k = (t - blinkAt) / 140; sy = k < 1 ? 1 - k * .9 : k < 2 ? .1 + (k - 1) * .9 : 1; if (k >= 2) blinkAt = t + 2200 + Math.random() * 3200; }
      el.eyes.forEach(e => e.setAttribute("transform", `translate(${e.dataset.x} ${e.dataset.y}) scale(1 ${sy.toFixed(2)})`));
      el.ear.setAttribute("opacity", (speaking ? .35 + amp * .65 : .3 + .1 * Math.sin(t / 600)).toFixed(2));
      const tilt = Math.sin(t / 1700) * 2.2, bob = speaking ? amp * 1.6 : 0;
      el.head.style.transform = `rotate(${tilt.toFixed(2)}deg) translateY(${(Math.sin(t / 900) * 1.2 - bob).toFixed(2)}px)`;
      if (speaking && words.length && audio.duration) { const k = Math.floor((audio.currentTime / audio.duration) * words.length * 1.04); words.forEach((w, i) => w.classList.toggle("on", i <= k)); }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
