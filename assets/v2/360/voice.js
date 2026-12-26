/* LignoX 360 – voice interview mode.
   The LignoX mascot reads each question (pre-recorded with the open-source Piper TTS, voice fa_IR-amir-medium),
   listens through the browser's free speech recognition (Google, fa-IR), maps the answer to an option and presses the same button the
   classic form uses, so answers, scoring and the report stay exactly as before. The classic form is one tap away. */
(() => {
  "use strict";
  const view = document.getElementById("view"); if (!view) return;
  const BASE = "/assets/v2/360/voice/fa/", IMG = "/assets/img/mascot/", MK = "lx360.mode";
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const fa = n => String(n).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const aid = () => { try { return (JSON.parse(localStorage.getItem("lx360.state.v1")) || {}).assessmentId || "x"; } catch (e) { return "x"; } };
  const modeGet = () => { try { return (JSON.parse(localStorage.getItem(MK)) || {})[aid()] || "ask"; } catch (e) { return "ask"; } };
  const modeSet = m => { let o = {}; try { o = JSON.parse(localStorage.getItem(MK)) || {}; } catch (e) { o = {}; } if (typeof o !== "object") o = {}; o[aid()] = m; localStorage.setItem(MK, JSON.stringify(o)); };
  let mode = modeGet();          // voice | text | ask (asked once per assessment, right after the intake form)
  let lines = {}; fetch(BASE + "manifest.json").then(r => r.json()).then(j => { lines = j.lines || {}; }).catch(() => {});

  /* ---------- panel ---------- */
  const app = view.parentElement;
  const panel = document.createElement("div");
  panel.className = "vx"; panel.setAttribute("role", "region"); panel.dataset.lxSkip = "1"; panel.hidden = true; panel.setAttribute("aria-label", "مصاحبه صوتی با مشاور لیگنواکس");
  panel.innerHTML = `
    <div class="vx-av" aria-hidden="true"><div class="vx-halo"></div><div class="vx-floor"></div>
      <img class="vx-body" src="${IMG}robot_body.webp" alt="" />
      <div class="vx-head" id="vxHead"><img src="${IMG}robot_head.webp" alt="" />
        <svg class="vx-face" viewBox="0 0 570 380"><defs>
          <clipPath id="vxVisor"><rect x="180" y="133" width="300" height="180" rx="80" transform="rotate(-4 330 223)"/></clipPath>
          <filter id="vxGlow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <radialGradient id="vxEarG"><stop offset="0" stop-color="#FFC86A" stop-opacity=".95"/><stop offset=".55" stop-color="#FFC86A" stop-opacity=".4"/><stop offset="1" stop-color="#FFC86A" stop-opacity="0"/></radialGradient></defs>
          <circle id="vxEar" cx="90" cy="245" r="42" fill="url(#vxEarG)" opacity=".45"/>
          <g clip-path="url(#vxVisor)"><g id="vxFace" transform="rotate(-8 348 230)" filter="url(#vxGlow)" fill="#FFC86A" stroke="#FFC86A" stroke-linecap="round">
            <g id="vxEyeL" transform="translate(268 227)"><path class="a" d="M-22 8 Q0 -24 22 8" fill="none" stroke-width="9"/><ellipse class="o" rx="20" ry="25" stroke="none" style="display:none"/></g>
            <g id="vxEyeR" transform="translate(428 205)"><path class="a" d="M-22 8 Q0 -24 22 8" fill="none" stroke-width="9"/><ellipse class="o" rx="20" ry="25" stroke="none" style="display:none"/></g>
            <rect id="vxMouth" x="325" y="264.5" width="60" height="5" rx="2.5" stroke="none"/>
            <path id="vxSmile" d="M323 258 Q355 290 387 258" fill="none" stroke-width="9" style="display:none"/>
          </g></g></svg></div></div>
    <div class="vx-side">
      <p class="vx-tag"><i></i>مشاور هوشمند لیگنواکس · ارزیابی ۳۶۰</p>
      <p class="vx-say" id="vxSay" aria-live="polite"></p>
      <div id="vxBody"></div>
    </div>`;
  app.insertBefore(panel, view);
  const $ = id => document.getElementById(id);
  const sayEl = $("vxSay"), bodyEl = $("vxBody");
  const face = { head: $("vxHead"), ear: $("vxEar"), eyeL: $("vxEyeL"), eyeR: $("vxEyeR"), mouth: $("vxMouth"), smile: $("vxSmile") };

  const liveUI = () => {
    bodyEl.innerHTML = `<div class="vx-live"><span class="vx-bars" id="vxBars">${"<i></i>".repeat(9)}</span><span class="vx-state" id="vxState"></span></div>
      <p class="vx-heard" id="vxHeard"></p><p class="vx-note" id="vxNote" hidden></p>
      <div class="vx-ctl"><button type="button" id="vxRep">تکرار سؤال</button><button type="button" id="vxMic">قطع میکروفون</button><button type="button" id="vxText">ادامه با فرم متنی</button></div>`;
    $("vxRep").onclick = () => { unlock(); ask(true); };
    $("vxMic").onclick = () => { micOn = !micOn; $("vxMic").textContent = micOn ? "قطع میکروفون" : "وصل میکروفون"; if (micOn) listen(); else { stopRec(); state("میکروفون خاموش است؛ گزینه را لمس کنید."); } };
    $("vxText").onclick = () => setMode("text");
  };
  const state = t => { const s = $("vxState"); if (s) s.textContent = t; };
  const heard = h => { const e = $("vxHeard"); if (e) e.innerHTML = h; };
  const note = t => { const e = $("vxNote"); if (e) { e.textContent = t || ""; e.hidden = !t; } };

  /* ---------- audio + lip sync ---------- */
  const audio = new Audio(); audio.preload = "auto"; audio.crossOrigin = "anonymous";
  let actx = null, an = null, buf = null, micAn = null, micBuf = null, micStream = null;
  function unlock() {
    try {
      if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); const src = actx.createMediaElementSource(audio); an = actx.createAnalyser(); an.fftSize = 512; buf = new Uint8Array(an.fftSize); src.connect(an); an.connect(actx.destination); }
      if (actx.state === "suspended") actx.resume();
    } catch (e) { /* plays without lip-sync analysis */ }
  }
  const rms = (A, B) => { if (!A) return 0; A.getByteTimeDomainData(B); let s = 0; for (let i = 0; i < B.length; i++) { const v = (B[i] - 128) / 128; s += v * v; } return Math.sqrt(s / B.length); };
  async function micPermit() { // ask once for the mic, then release it so Chrome's recognizer can own the microphone
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return !!SR;
    try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); st.getTracks().forEach(t => t.stop()); return true; } catch (e) { return false; }
  }
  async function micInit() {
    if (!STT_URL) return micPermit();
    if (micStream || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return !!micStream;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      unlock(); if (actx) { const s = actx.createMediaStreamSource(micStream); micAn = actx.createAnalyser(); micAn.fftSize = 512; micBuf = new Uint8Array(micAn.fftSize); s.connect(micAn); }
      return true;
    } catch (e) { return false; }
  }

  let speaking = false, listening = false, mood = "idle", smileUntil = 0, words = [];
  function setWords(text) { sayEl.innerHTML = text.split(/\s+/).map(w => `<span class="w">${w.replace(/[<>&]/g, "")}</span>`).join(" "); words = [...sayEl.querySelectorAll(".w")]; }
  function say(key, text) {
    return new Promise(res => {
      stopRec(); setWords(text || lines[key] || ""); speaking = true; panel.classList.add("is-speaking"); state("در حال پرسیدن…");
      let done = false; const end = () => { if (done) return; done = true; speaking = false; panel.classList.remove("is-speaking"); words.forEach(w => w.classList.add("on")); res(); };
      audio.onended = end; audio.onerror = end; audio.src = BASE + key + ".mp3";
      const p = audio.play(); if (p && p.catch) p.catch(() => { end(); state("برای شنیدن صدا، «تکرار سؤال» را بزنید."); });
      setTimeout(end, 30000);
    });
  }
  const pickAck = () => ["ack1", "ack2", "ack3"][Math.floor(Math.random() * 3)];

  /* face animation */
  let blinkAt = performance.now() + 2500, nod = 0;
  function frame(t) {
    const amp = speaking ? Math.min(1, rms(an, buf) * 5.5) : 0, mic = listening ? Math.min(1, rms(micAn, micBuf) * 8) : 0;
    const open = speaking ? 4 + amp * 30 : 5;
    face.mouth.setAttribute("height", open.toFixed(1)); face.mouth.setAttribute("y", (267 - open / 2).toFixed(1));
    face.mouth.setAttribute("width", (speaking ? 56 - amp * 10 : 60).toFixed(1)); face.mouth.setAttribute("x", (speaking ? 327 + amp * 5 : 325).toFixed(1));
    const happy = t < smileUntil; face.smile.style.display = happy ? "" : "none"; face.mouth.style.display = happy ? "none" : "";
    const ovals = listening && !happy;
    [face.eyeL, face.eyeR].forEach(e => { e.querySelector(".a").style.display = ovals ? "none" : ""; e.querySelector(".o").style.display = ovals ? "" : "none"; });
    let sy = 1; if (t > blinkAt) { const k = (t - blinkAt) / 140; sy = k < 1 ? 1 - k * .9 : k < 2 ? .1 + (k - 1) * .9 : 1; if (k >= 2) blinkAt = t + 2200 + Math.random() * 3200; }
    face.eyeL.setAttribute("transform", `translate(268 227) scale(1 ${sy.toFixed(2)})`); face.eyeR.setAttribute("transform", `translate(428 205) scale(1 ${sy.toFixed(2)})`);
    face.ear.setAttribute("opacity", (listening ? .35 + mic * .65 : speaking ? .3 + amp * .5 : .3 + .1 * Math.sin(t / 600)).toFixed(2));
    nod *= .92; const tilt = Math.sin(t / 1700) * 2.2 + (listening ? 3 : 0), bob = speaking ? amp * 1.6 : 0;
    face.head.style.transform = `rotate(${(tilt + nod).toFixed(2)}deg) translateY(${(Math.sin(t / 900) * 1.2 - bob).toFixed(2)}px)`;
    const bars = document.querySelectorAll("#vxBars i"), lvl = speaking ? amp : mic;
    bars.forEach((b, i) => { const w = Math.sin(t / 110 + i * .9) * .5 + .5; b.style.height = (6 + lvl * 24 * (.45 + .55 * w)).toFixed(1) + "px"; });
    if (speaking && words.length && audio.duration) { const k = Math.floor((audio.currentTime / audio.duration) * words.length * 1.04); words.forEach((w, i) => w.classList.toggle("on", i <= k)); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- understanding the answer ---------- */
  const NUMW = { "یک": 1, "یه": 1, "اول": 1, "اولی": 1, "دو": 2, "دوم": 2, "دومی": 2, "سه": 3, "سوم": 3, "سومی": 3, "چهار": 4, "چار": 4, "چهارم": 4, "چهارمی": 4, "پنج": 5, "پنجم": 5, "پنجمی": 5 };
  const TENS = { "ده": 10, "بیست": 20, "سی": 30, "چهل": 40, "پنجاه": 50, "شصت": 60, "هفتاد": 70, "هشتاد": 80, "نود": 90, "صد": 100 };
  const LIK = [ // longest phrases first inside each level; levels checked by phrase length overall
    [5, ["خیلی زیاد", "کاملا", "کامل", "صد در صد", "صددرصد", "همیشه", "عالی", "دقیقا", "بی نقص"]],
    [1, ["اصلا", "هیچ", "وجود نداره", "وجود ندارد", "نداریم", "هرگز", "هیچ وقت", "صفر"]],
    [2, ["خیلی کم", "به ندرت", "کم", "ضعیف", "یه کمی", "کمی", "خیلی نه"]],
    [3, ["تا حدی", "تا حدودی", "متوسط", "نسبتا", "بعضی وقتا", "بعضی وقت ها", "گاهی", "نصفه", "معمولی", "بد نیست", "نیمه"]],
    [4, ["زیاد", "خوب", "بیشتر وقتا", "اغلب", "اکثرا", "منظم", "تقریبا کامل"]]
  ];
  const norm = s => String(s || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[ًٌٍَُِّْ]/g, "").replace(/\u200c/g, " ").replace(/[؟?!.،,:;«»"'()٪%…\-–]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  const numsIn = s => { // spoken Persian numbers → digits ("هشتاد و پنج" → 85)
    const out = []; const t = norm(s).split(" ");
    for (let i = 0; i < t.length; i++) {
      if (/^\d+$/.test(t[i])) { out.push(+t[i]); continue; }
      if (TENS[t[i]] != null) { let v = TENS[t[i]]; if (t[i + 1] === "و" && NUMW[t[i + 2]] && NUMW[t[i + 2]] < 10) { v += NUMW[t[i + 2]]; i += 2; } out.push(v); }
      else if (NUMW[t[i]] != null) out.push(NUMW[t[i]]);
    }
    return out;
  };
  const has = (s, p) => (" " + s + " ").includes(" " + p + " ");
  function match(text, opts, likert) {
    const s = norm(text); if (!s) return null;
    if (/تکرار|دوباره (بگو|بخون|بپرس)|نشنیدم|متوجه نشدم/.test(s)) return { cmd: "repeat" };
    if (/(سوال|سؤال) ?قبلی|برگرد/.test(s)) return { cmd: "back" };
    if (/فرم متنی|متنی ادامه|حالت متنی/.test(s)) return { cmd: "text" };
    if (/نامرتبط|ربطی (به ما )?ندار|مربوط (به ما )?نیست|موضوعیت ندار|به ما مربوط نمیشه/.test(s)) return { na: true };
    if (/نمی ?دونم|نمی ?دانم|مطمئن نیستم|اطلاع ندارم|خبر ندارم|نمیدونم/.test(s)) return { dk: true };
    const n = opts.length, tok = s.split(" ");
    // "گزینه ۳" / a bare number
    const gm = s.match(/گزینه (\S+)/); if (gm) { const v = /^\d$/.test(gm[1]) ? +gm[1] : NUMW[gm[1]]; if (v >= 1 && v <= n) return { idx: v - 1 }; }
    if (likert) { let hit = null, len = 0; LIK.forEach(([lv, ps]) => ps.forEach(p => { if (p.includes(" ") && has(s, p) && p.length > len) { hit = lv; len = p.length; } })); if (hit) return { idx: Math.min(n, hit) - 1 }; }
    if (likert && tok.length <= 3) { for (const w of tok) { if (w === "یه" && tok.length > 1) continue; const v = /^\d$/.test(w) ? +w : NUMW[w]; if (v >= 1 && v <= n) return { idx: v - 1 }; } }
    // overlap with the option's own label
    let best = -1, bestScore = 0; const sn = numsIn(s);
    opts.forEach((o, i) => {
      const L = norm(o), lt = L.split(" ").filter(w => w.length > 1 && !["تا", "از", "و", "یا", "در", "به"].includes(w));
      let sc = 0; if (L && s.includes(L)) sc += 10;
      lt.forEach(w => { if (has(s, w)) sc += 1.5; });
      const ln = numsIn(L); if (ln.length && sn.length) { const hit = ln.filter(x => sn.includes(x)).length; sc += hit * 3; if (hit === ln.length) sc += 2; }
      if (/کمتر/.test(s) && /کمتر/.test(L)) sc += 1; if (/(بیش|بیشتر)/.test(s) && /بیش/.test(L)) sc += 1;
      if (sc > bestScore) { bestScore = sc; best = i; }
    });
    if (bestScore >= 3) return { idx: best };
    if (likert) { // generic intensity words
      let hit = null, len = 0;
      LIK.forEach(([lv, ps]) => ps.forEach(p => { if (has(s, p) && p.length > len) { hit = lv; len = p.length; } }));
      if (hit) return { idx: Math.min(n, hit) - 1 };
      for (const w of tok) { const v = /^\d$/.test(w) ? +w : NUMW[w]; if (v >= 1 && v <= n) return { idx: v - 1 }; }
    }
    return bestScore >= 1.5 ? { idx: best } : null;
  }
  window.LX360Voice = { match, norm, get engine() { return engine; } };

  /* ---------- recognition ----------
     Primary: the browser's free speech recognition (Google's service in Chrome/Edge, fa-IR), no server of ours.
     Optional: set window.LX360_STT_URL to a self-hosted Vosk server to record clips and send them there instead. */
  const STT_URL = window.LX360_STT_URL || "";   // optional self-hosted server; empty = use Google's free browser recognition
  let engine = STT_URL ? null : (SR ? "web" : "none"), vLoading = null, vPct = 0, cap = null;
  let rec = null, micOn = true, srOK = !!SR, misses = 0, qid = null, handled = false, restarts = 0;
  const wav16 = (chunks, rate) => { // Float32 chunks @rate → 16 kHz 16-bit mono WAV
    const len = chunks.reduce((n, c) => n + c.length, 0), src = new Float32Array(len); let o = 0; chunks.forEach(c => { src.set(c, o); o += c.length; });
    const ratio = rate / 16000, n = Math.floor(len / ratio), pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) { const a = Math.floor(i * ratio), z = Math.min(len, Math.floor((i + 1) * ratio)); let sum = 0; for (let j = a; j < z; j++) sum += src[j]; const v = sum / Math.max(1, z - a); pcm[i] = Math.max(-1, Math.min(1, v)) * 32767; }
    const buf = new ArrayBuffer(44 + n * 2), d = new DataView(buf), w = (p, t) => { for (let i = 0; i < t.length; i++) d.setUint8(p + i, t.charCodeAt(i)); };
    w(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 16000, true); d.setUint32(28, 32000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); w(36, "data"); d.setUint32(40, n * 2, true);
    new Int16Array(buf, 44).set(pcm); return new Blob([buf], { type: "audio/wav" });
  };
  async function sendClip(blob) {
    state("در حال تشخیص پاسخ…");
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
      const r = await fetch(STT_URL, { method: "POST", body: blob, headers: { "content-type": "audio/wav" }, signal: ctl.signal }); clearTimeout(t);
      if (!r.ok) throw new Error(r.status);
      const j = await r.json(); const alts = (j.alternatives && j.alternatives.length ? j.alternatives : [j.text || ""]).filter(Boolean);
      if (!alts.length) { handled = true; return onAnswer([""]); }
      heard(`شما: <b>${alts[0].replace(/[<>&]/g, "")}</b>`); handled = true; onAnswer(alts);
    } catch (e) { handled = true; state("ارتباط با سرور گفتار برقرار نشد؛ گزینه را لمس کنید یا دوباره بگویید."); setTimeout(() => { if (curQuiz() && curQuiz().dataset.qid === qid && !speaking) listen(); }, 1500); }
  }
  function voskLoad() { // connect the recorder to LignoX's speech server
    if (!STT_URL) return Promise.resolve(engine === "web");
    if (vLoading) return vLoading;
    vLoading = (async () => {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
      const h = await fetch(STT_URL.replace(/\/v1\/stt$/, "/health"), { signal: ctl.signal }); clearTimeout(t); if (!h.ok) throw new Error("health");
      unlock(); if (!micStream) await micInit(); if (!micStream || !actx) throw new Error("no mic");
      const src = actx.createMediaStreamSource(micStream), node = actx.createScriptProcessor(4096, 1, 1), mute = actx.createGain(); mute.gain.value = 0;
      cap = { chunks: [], pre: [], on: false, sil: 0, len: 0, floor: .01 };
      const per = 4096 / actx.sampleRate;
      node.onaudioprocess = e => {
        if (!listening || engine !== "server" || handled) { cap.chunks = []; cap.on = false; cap.pre = []; return; }
        const x = new Float32Array(e.inputBuffer.getChannelData(0)); let ss = 0; for (let i = 0; i < x.length; i++) ss += x[i] * x[i]; const r = Math.sqrt(ss / x.length);
        const th = Math.max(.018, cap.floor * 3.2);
        if (!cap.on) { cap.floor = cap.floor * .95 + r * .05; cap.pre.push(x); if (cap.pre.length > 3) cap.pre.shift(); if (r > th) { cap.on = true; cap.chunks = cap.pre.slice(); cap.sil = 0; cap.len = 0; state("در حال شنیدن…"); } return; }
        cap.chunks.push(x); cap.len += per; cap.sil = r > th * .7 ? 0 : cap.sil + per;
        if (cap.sil > .8 || cap.len > 8) { const clip = wav16(cap.chunks, actx.sampleRate); cap.chunks = []; cap.on = false; cap.pre = []; listening = false; panel.classList.remove("is-listening"); sendClip(clip); }
      };
      src.connect(node); node.connect(mute); mute.connect(actx.destination);
      engine = "server"; return true;
    })().catch(err => { vLoading = null; engine = srOK ? "web" : "none"; if (micStream && engine === "web") { micStream.getTracks().forEach(t => t.stop()); micStream = null; micAn = null; } return false; });
    return vLoading;
  }
  function stopRec() { listening = false; panel.classList.remove("is-listening"); if (rec) { try { rec.onend = null; rec.abort(); } catch (e) { /* ignore */ } rec = null; } }
  function listen() {
    stopRec(); if (!micOn || mode !== "voice" || !curQuiz()) return;
    handled = false;
    if (engine === "server") { listening = true; panel.classList.add("is-listening"); state("گوش می‌دهم… جوابتان را بگویید"); return; }
    if (engine === null) { state("در حال اتصال به سرور گفتار… (می‌توانید گزینه را لمس کنید)"); vLoading && vLoading.then(() => { if (!handled && curQuiz() && curQuiz().dataset.qid === qid && !speaking) listen(); }); return; }
    if (engine !== "web" || !srOK) { state("جواب را با لمس یکی از گزینه‌ها ثبت کنید."); return; }
    rec = new SR(); rec.lang = "fa-IR"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 4;
    let gotSound = false;
    rec.onstart = () => { listening = true; panel.classList.add("is-listening"); state("گوش می‌دهم… جوابتان را بگویید"); };
    rec.onsoundstart = () => { gotSound = true; };
    rec.onresult = e => {
      const r = e.results[e.results.length - 1], alts = [...r].map(a => a.transcript);
      heard(`شما: <b>${alts[0].replace(/[<>&]/g, "")}</b>`);
      if (r.isFinal && !handled) { handled = true; onAnswer(alts); }
    };
    rec.onerror = e => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { srOK = false; note("دسترسی میکروفون داده نشد. گزینه‌ها را لمس کنید یا از نوار آدرس مرورگر اجازه‌ی میکروفون را بدهید."); }
      else if (e.error === "network") { srOK = false; note("سرویس تشخیص گفتار گوگل در دسترس نیست (روی برخی اینترنت‌های داخل ایران مسدود است). گزینه را لمس کنید."); }
      else if (e.error === "language-not-supported" || e.error === "audio-capture") { srOK = false; note("تشخیص گفتار فارسی در این مرورگر در دسترس نیست؛ از Chrome یا Edge استفاده کنید یا گزینه را لمس کنید."); }
    };
    rec.onend = () => { listening = false; panel.classList.remove("is-listening"); rec = null;
      if (!handled && mode === "voice" && micOn && srOK && curQuiz() && curQuiz().dataset.qid === qid && restarts++ < 4) setTimeout(listen, 300);
      else if (!handled) state("برای جواب، گزینه را لمس کنید یا «تکرار سؤال» را بزنید."); };
    try { rec.start(); } catch (e) { srOK = false; state("جواب را با لمس یکی از گزینه‌ها ثبت کنید."); }
  }
  async function onAnswer(alts) {
    const card = curQuiz(); if (!card) return;
    const btns = [...card.querySelectorAll(".x-opt")], likert = !card.querySelector(".x-choice");
    const labels = btns.map(b => (b.querySelector("span") || b).textContent);
    let m = null; for (const a of alts) { m = match(a, labels, likert); if (m) break; }
    if (!m) { misses++; if (misses <= 2) { await say("retry"); } else state("متوجه نشدم؛ دوباره بگویید یا گزینه را لمس کنید."); listen(); return; }
    misses = 0;
    if (m.cmd === "repeat") return ask(true);
    if (m.cmd === "back") { const b = $("qBack"); if (b) b.click(); return; }
    if (m.cmd === "text") return setMode("text");
    const target = m.dk ? card.querySelector("[data-dk]") : m.na ? card.querySelector("[data-na]") : btns[m.idx];
    if (!target) return listen();
    target.classList.add("vx-hit"); smileUntil = performance.now() + 1100; nod = -5;
    state(m.dk ? "ثبت شد: نمی‌دانم" : m.na ? "ثبت شد: نامرتبط" : `ثبت شد: ${fa(m.idx + 1)} · ${labels[m.idx]}`);
    if (Math.random() < .55) await say(pickAck()); else await new Promise(r => setTimeout(r, 650));
    target.click();
  }

  /* ---------- flow ---------- */
  const curQuiz = () => view.querySelector(".x-quiz[data-qid]");
  let introDone = sessionStorage.getItem("lx360.vintro") === "1", wasQuiz = false;
  async function ask(again) {
    const card = curQuiz(); if (!card) return;
    qid = card.dataset.qid; restarts = 0; heard(""); 
    if (!again && !introDone) { introDone = true; sessionStorage.setItem("lx360.vintro", "1"); const answered = card.querySelector(".x-saved") && card.querySelector(".x-saved").textContent.trim(); await say(answered ? "resume" : "intro"); if (!curQuiz() || curQuiz().dataset.qid !== qid) return; }
    const q = card.querySelector("#qText"); await say(qid, q ? q.textContent : "");
    if (curQuiz() && curQuiz().dataset.qid === qid) listen();
  }
  function chooser() {
    sayEl.textContent = "سلام! ارزیابی را چطور ادامه دهیم؟ می‌توانید با من گفتگو کنید یا مثل قبل فرم را پر کنید.";
    bodyEl.innerHTML = `<div class="vx-choose">
      <button type="button" class="pri" id="vxGoVoice"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span><span><b>مصاحبه صوتی با مشاور</b><small>سؤال‌ها را می‌شنوید و جواب را می‌گویید؛ اجازه‌ی میکروفون لازم است.</small></span></button>
      <button type="button" id="vxGoText"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg></span><span><b>فرم متنی</b><small>همان روش قبلی؛ گزینه‌ها را خودتان انتخاب می‌کنید.</small></span></button></div>`;
    $("vxGoVoice").onclick = () => setMode("voice");
    $("vxGoText").onclick = () => setMode("text");
    view.style.display = "none"; panel.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  async function setMode(m) {
    mode = m; modeSet(m); stopRec(); audio.pause(); speaking = false; view.style.display = "";
    if (m === "voice") { unlock(); liveUI(); state("در حال آماده‌سازی…"); const ok = await micInit(); if (!ok) { note("میکروفون در دسترس نیست. سؤال‌ها خوانده می‌شوند و جواب را با لمس گزینه ثبت می‌کنید."); micOn = false; const b = $("vxMic"); if (b) b.textContent = "وصل میکروفون"; } else voskLoad().then(ok2 => { if (!ok2 && engine !== "web") note("تشخیص گفتار در دسترس نیست؛ سؤال‌ها خوانده می‌شوند و جواب را لمس می‌کنید."); }); }
    sync(true);
    if (m === "voice") ask(false);
  }
  function addSwitch() {
    const card = view.querySelector(".x-quiz"); if (!card || card.querySelector(".vx-switch")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "vx-switch";
    b.innerHTML = `<img src="${IMG}pose1.jpg" alt="" />مصاحبه صوتی با مشاور لیگنواکس`; b.onclick = () => setMode("voice");
    card.insertBefore(b, card.firstChild);
  }
  let lastQid = null;
  function sync(force) {
    const card = curQuiz(), inQuiz = !!card;
    if (inQuiz && !wasQuiz && !force) { const m0 = modeGet(); if (m0 !== mode) { mode = m0; if (mode === "voice") { liveUI(); micInit().then(ok => { if (ok) voskLoad(); }); } } }
    if (inQuiz) {
      if (mode === "text") { panel.hidden = true; addSwitch(); }
      else { panel.hidden = false; if (mode === "ask" && (force || !bodyEl.querySelector(".vx-choose"))) chooser(); }
      if (mode === "voice" && card.dataset.qid !== lastQid && !force) { lastQid = card.dataset.qid; misses = 0; stopRec(); audio.pause(); ask(false); }
      if (force) lastQid = card.dataset.qid;
    } else {
      stopRec();
      if (wasQuiz && mode === "voice" && location.hash === "#results") { say("closing").then(() => { panel.hidden = true; }); }
      else if (!speaking) panel.hidden = true;
    }
    wasQuiz = inQuiz;
  }
  new MutationObserver(() => sync(false)).observe(view, { childList: true });
  sync(false);
})();
