/* LignoX 360 Deep — questionnaire + report UI (client-side only, founder preview).
 * State is kept in localStorage (lx360.deep.v1) on this device. Scoring: deep-engine.js (deterministic).
 * Access: ?preview=founder, or a signed activation code verified in the browser (deep-activation.js, Ed25519).
 * TODO(server): add online activation-code redemption (single-use / device-bound):
 *   POST /api/deep/redeem  { code }  ->  { ok, token, expiresAt }   (issued after card-to-card payment is confirmed)
 *   then set window.LX_DEEP_GATE = true for the redeemed session. Until then Deep is not publicly available.
 */
(() => {
  "use strict";
  const params = new URLSearchParams(location.search);
  window.LX_DEEP_GATE = params.get("preview") === "founder";
  const E = window.LX360Deep, fa = E.fa;
  const KEY = "lx360.deep.v1", SCAN_KEY = "lx360.state.v1", DATA = "/assets/v2/360/data/";
  const view = document.getElementById("view");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let bank, cfg, state;

  const A = window.LX360DeepActivation;
  let activation = null;
  const INCLUDED = ["۲۴۰ سؤال در ۲۰ حوزه سازمانی؛ پاسخ «نمی‌دانم» صفر حساب نمی‌شود", "خلاصه مدیریتی یک‌صفحه‌ای: امتیاز کلی، سطح بلوغ، سه قوت، سه ضعف و سه اقدام نخست",
    "۹ نمودار: امتیاز کلی، نیم‌رخ راداری ۲۰ حوزه، فاصله تا هدف، توزیع سطوح بلوغ، نقشه حرارتی حوزه × بُعد، کامل بودن داده، ماتریس اولویت، گراف وابستگی حوزه‌ها و گانت ۹۰ روزه",
    "موانع بحرانی با شدت، و فرضیه‌های ریشه‌ای با شماره پرسش‌های شاهد", "اقدامات اولویت‌دار با مسئول، بازه زمانی و گام اول", "جدول شاخص‌های پایش با جهت مطلوب و مسئول", "جزئیات هر حوزه و نسخه چاپی A4 / PDF"];
  function gateView(err, cfg) {
    const tg = (cfg && cfg.telegramBot) || "https://t.me/";
    return `<div class="dg" role="region" aria-labelledby="gateTitle">
      <div class="dg-main">
        <h2 class="dg-title" id="gateTitle">ارزیابی تخصصی Deep <span>— ۲۴۰ سؤال — <b class="dg-price">۱٬۹۵۰٬۰۰۰ تومان</b></span></h2>
        <p class="dg-meta"><span>۲۰ حوزه سازمانی</span><span>۹ نمودار تحلیلی</span><span>نقشه راه ۹۰ روزه</span></p>
        <p class="dg-lede">تحلیل عمیق سازمان با گزارش تصویری و نقشه راه ۹۰ روزه. فعال‌سازی پس از پرداخت کارت‌به‌کارت و دریافت کد فعال‌سازی انجام می‌شود.</p>
        <h3 class="dg-h3">در گزارش Deep</h3>
        <ul class="dg-inc">${INCLUDED.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      </div>
      <form class="dg-act" id="dgForm" onsubmit="return false" novalidate>
        <h3 class="dg-h3">کد فعال‌سازی دارید؟</h3>
        <label for="dgCode" class="dg-lab">کد فعال‌سازی</label>
        <textarea id="dgCode" name="code" rows="3" dir="ltr" spellcheck="false" autocomplete="off" autocapitalize="off" aria-describedby="dgErr dgHelp" ${err ? 'aria-invalid="true"' : ""}></textarea>
        <p class="dg-help" id="dgHelp">کد را کامل و همان‌طور که دریافت کرده‌اید جای‌گذاری کنید. بررسی کد در همین مرورگر انجام می‌شود.</p>
        <p class="dg-err" id="dgErr" role="alert">${err ? esc(err) : ""}</p>
        <button class="btn lx-btn-deep dg-submit" type="button" data-act="activate">فعال‌سازی Deep</button>
        <div class="dg-links"><a href="${esc(tg)}" target="_blank" rel="noopener">دریافت کد از ربات تلگرام</a><a href="/contact/">تماس برای پرداخت و فعال‌سازی</a><a href="/360/">بازگشت به Scan رایگان</a></div>
      </form>
      <p class="dg-note">${esc("این مدل پیشنهادی است و هنوز با داده میدانی اعتبارسنجی و کالیبره نشده است.")}</p></div>`;
  }
  function showGate(err) {
    const paint = cfg => { view.innerHTML = gateView(err, cfg); };
    fetch(DATA + "deep-pubkey.json").then(r => r.json()).then(paint).catch(() => paint(null));
  }
  function onGateClick(e) {
    const b = e.target.closest("[data-act=activate]"); if (!b || window.LX_DEEP_GATE) return;
    const ta = document.getElementById("dgCode"), er = document.getElementById("dgErr");
    if (!ta.value.trim()) { er.textContent = "کد فعال‌سازی را وارد کنید."; ta.setAttribute("aria-invalid", "true"); ta.focus(); return; }
    b.disabled = true; b.textContent = "در حال بررسی…";
    A.verify(ta.value).then(r => {
      if (r.ok) { A.store(r); activation = r.payload; window.LX_DEEP_GATE = true; view.removeEventListener("click", onGateClick); boot(); }
      else { er.textContent = r.message; ta.setAttribute("aria-invalid", "true"); b.disabled = false; b.textContent = "فعال‌سازی Deep"; ta.focus(); }
    });
  }
  if (window.LX_DEEP_GATE) boot();
  else {
    view.innerHTML = `<p class="dr-loading">در حال بررسی دسترسی…</p>`;
    view.addEventListener("click", onGateClick);
    const go = r => { if (r && r.ok) { activation = r.payload; window.LX_DEEP_GATE = true; view.removeEventListener("click", onGateClick); boot(); } else showGate(r && !r.ok && r.error !== "config" ? r.message : ""); };
    if (A) A.current().then(go, () => go(null)); else showGate("");
  }

  function boot() {

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ } };
  const scanIntake = () => { try { const s = JSON.parse(localStorage.getItem(SCAN_KEY)); return (s && s.intake) || {}; } catch (e) { return {}; } };
  const fresh = () => ({ v: 1, createdAt: new Date().toISOString(), intake: Object.assign({}, scanIntake()), answers: {}, page: -1, completedAt: null, demo: false });

  Promise.all(["question-bank-deep.v1.json", "model-config-deep.v1.json"].map(f => fetch(DATA + f).then(r => { if (!r.ok) throw new Error(f); return r.json(); })))
    .then(([b, c]) => { bank = b; cfg = c; init(); })
    .catch(() => { view.innerHTML = `<div class="x-card"><p>بارگذاری مدل ارزیابی Deep ممکن نشد. اتصال را بررسی کنید و صفحه را دوباره بارگذاری کنید.</p></div>`; });

  const domains = () => bank.domainOrder.filter(d => E.visibleQuestions(bank, state.intake, d).length);
  const visible = () => E.visibleQuestions(bank, state.intake);
  const answeredCount = () => visible().filter(q => state.answers[q.id] !== undefined).length;

  function init() {
    state = load() || fresh();
    if (!state.intake || !Object.keys(state.intake).length) state.intake = Object.assign({}, scanIntake());
    save();
    view.addEventListener("click", onClick);
    if (state.completedAt) render("report"); else if (state.page >= 0) render("domain"); else render("start");
  }
  function top() { const a = document.getElementById("app"); if (a) a.scrollIntoView({ behavior: "auto", block: "start" }); }
  function render(v) {
    if (v === "start") view.innerHTML = startView();
    else if (v === "intake") view.innerHTML = intakeView();
    else if (v === "domain") view.innerHTML = domainView();
    else if (v === "report") view.innerHTML = reportView();
  }

  function onClick(e) {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const act = b.dataset.act;
    if (act === "intake") { render("intake"); top(); }
    else if (act === "resume") { state.page = Math.max(0, state.page); save(); render("domain"); top(); }
    else if (act === "new") { if (!confirm("پاسخ‌های ذخیره‌شده Deep پاک شوند و ارزیابی جدید آغاز شود؟")) return; state = fresh(); save(); render("intake"); top(); }
    else if (act === "demo") { demoFill(); render("report"); top(); }
    else if (act === "saveIntake") { readIntake(); state.page = 0; save(); render("domain"); top(); }
    else if (act === "prev") { if (state.page <= 0) { render("intake"); } else { state.page--; save(); render("domain"); } top(); }
    else if (act === "next") { const n = domains().length; if (state.page < n - 1) { state.page++; save(); render("domain"); } else { state.completedAt = new Date().toISOString(); save(); render("report"); } top(); }
    else if (act === "jump") { state.page = Number(b.dataset.i); save(); render("domain"); top(); }
    else if (act === "report") { state.completedAt = state.completedAt || new Date().toISOString(); save(); render("report"); top(); }
    else if (act === "edit") { state.completedAt = null; state.page = 0; save(); render("domain"); top(); }
    else if (act === "print") { window.dispatchEvent(new Event("beforeprint")); if (window.LX360DeepCharts) window.LX360DeepCharts.resize(); setTimeout(() => window.print(), 60); }
  }

  /* ---------- start / intake ---------- */
  function startView() {
    const n = answeredCount(), has = n > 0;
    return `<div class="x-card dp-start">
      <p class="dp-kicker">پیش‌نمایش بنیان‌گذار · LignoX 360 Deep</p>
      <h2 class="dp-h2">ارزیابی عمیق ۲۰ حوزه سازمانی</h2>
      <p>${fa(visible().length)} پرسش در ${fa(domains().length)} حوزه؛ هر حوزه در یک صفحه. پاسخ «نمی‌دانم» امتیاز صفر نمی‌گیرد و از محاسبه کنار گذاشته می‌شود. پاسخ‌ها در مرورگر همین دستگاه ذخیره می‌شوند.</p>
      ${Object.keys(state.intake).length ? `<p class="dp-note">اطلاعات پایه از Scan قبلی همین دستگاه بارگذاری شد؛ می‌توانید آن را ویرایش کنید.</p>` : ""}
      <p class="dp-warn">${esc(cfg.statements.validation)}</p>
      <div class="dp-actions">
        ${has ? `<button class="btn btn-primary" data-act="resume">ادامه ارزیابی (${fa(n)} از ${fa(visible().length)} پاسخ)</button>` : `<button class="btn btn-primary" data-act="intake">شروع ارزیابی Deep</button>`}
        <button class="btn btn-ghost dp-ghost" data-act="demo">پر کردن با داده نمایشی</button>
        ${has ? `<button class="btn btn-ghost dp-ghost" data-act="new">ارزیابی جدید</button>` : ""}
      </div></div>`;
  }
  const INTAKE_KEYS = () => Object.keys(bank.intake).filter(k => !bank.intake[k].multi && Array.isArray(bank.intake[k].options));
  function intakeView() {
    const fields = INTAKE_KEYS().map(k => { const f = bank.intake[k], v = state.intake[k];
      return `<label class="dp-field"><span>${esc(f.label)}</span><select name="${k}"><option value="">انتخاب کنید</option>${f.options.map(([o, l]) => `<option value="${esc(o)}" ${v === o ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`; }).join("");
    return `<form class="x-card" id="dpIntake" onsubmit="return false">
      <p class="dp-kicker">مرحله ۱ — شناخت سازمان</p><h2 class="dp-h2">اطلاعات پایه</h2>
      <p class="dp-note">نوع تولید یا خدمات تعیین می‌کند کدام حوزه‌ها پرسیده شوند (مثلاً تولید و نگهداری برای کسب‌وکار خدماتی یا بازرگانی حذف می‌شوند).</p>
      <div class="dp-grid">${fields}</div>
      <div class="dp-nav"><span></span><button class="btn btn-primary" data-act="saveIntake">ادامه به پرسش‌ها</button></div></form>`;
  }
  function readIntake() {
    const f = document.getElementById("dpIntake"); if (!f) return;
    INTAKE_KEYS().forEach(k => { const el = f.elements[k]; if (el && el.value) state.intake[k] = el.value; else delete state.intake[k]; });
  }

  /* ---------- domain page ---------- */
  function progress() {
    const tot = visible().length, n = answeredCount();
    return `<div class="dp-prog-wrap"><div class="dp-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${n}" aria-valuetext="${fa(n)} از ${fa(tot)} پاسخ"><i style="width:${tot ? (n / tot) * 100 : 0}%"></i></div>
      <p class="dp-meta"><span>${fa(n)} از ${fa(tot)} پاسخ</span><span>ذخیره خودکار در این دستگاه</span></p></div>`;
  }
  function optionsFor(q) {
    const sc = bank.scales[q.scale];
    return sc.type === "likert5" ? sc.labels.map((l, i) => [i + 1, l]) : sc.options.map((o, i) => [i, o.label]);
  }
  function domainView() {
    const ds = domains(); state.page = Math.min(state.page, ds.length - 1);
    const d = ds[state.page], D = bank.domains[d], qs = E.visibleQuestions(bank, state.intake, d);
    const qhtml = qs.map((q, k) => {
      const a = state.answers[q.id], name = "a_" + q.id;
      const opts = optionsFor(q).map(([v, l]) => `<label class="dp-opt"><input type="radio" name="${name}" value="${v}" ${String(a) === String(v) ? "checked" : ""}/><span>${esc(l)}</span></label>`).join("");
      const extra = `<label class="dp-opt dp-opt-x"><input type="radio" name="${name}" value="dk" ${a === "dk" ? "checked" : ""}/><span>نمی‌دانم</span></label>` +
        (q.allowNotApplicable ? `<label class="dp-opt dp-opt-x"><input type="radio" name="${name}" value="na" ${a === "na" ? "checked" : ""}/><span>موضوعیت ندارد</span></label>` : "");
      return `<fieldset class="dp-q" id="q_${q.id}"><legend><span class="dp-qn">${fa(k + 1)}</span>${esc(q.text)}</legend>
        <p class="dp-sub">${esc(q.subcategory || "")}</p><div class="dp-opts">${opts}${extra}</div></fieldset>`;
    }).join("");
    const chips = ds.map((x, i) => `<button type="button" class="dp-chip${i === state.page ? " on" : ""}" data-act="jump" data-i="${i}" ${i === state.page ? 'aria-current="step"' : ""}>${esc(bank.domains[x].name)}</button>`).join("");
    const last = state.page === ds.length - 1;
    setTimeout(bindAnswers, 0);
    return `<div class="x-card">${progress()}
      <nav class="dp-chips" aria-label="حوزه‌ها">${chips}</nav>
      <p class="dp-kicker">حوزه ${fa(state.page + 1)} از ${fa(ds.length)}</p>
      <h2 class="dp-h2">${esc(D.name)} <small dir="ltr">${esc(D.en || "")}</small></h2>
      <p class="dp-note">${esc(D.description || "")}</p>
      <form id="dpForm" onsubmit="return false">${qhtml}</form>
      <div class="dp-nav"><button class="btn btn-ghost dp-ghost" data-act="prev">قبلی</button>
        <button class="btn btn-ghost dp-ghost" data-act="report">تهیه گزارش با پاسخ‌های فعلی</button>
        <button class="btn btn-primary" data-act="next">${last ? "پایان و تهیه گزارش" : "حوزه بعد"}</button></div></div>`;
  }
  function bindAnswers() {
    const f = document.getElementById("dpForm"); if (!f) return;
    f.addEventListener("change", e => {
      const t = e.target; if (!t.name || !t.name.startsWith("a_")) return;
      const id = t.name.slice(2), v = t.value; state.answers[id] = v === "dk" || v === "na" ? v : Number(v); state.demo = false; save();
      const p = view.querySelector(".dp-prog-wrap"); if (p) p.outerHTML = progress();
    });
  }

  /* ---------- demo ---------- */
  // Realistic mixed profile: a few strong domains, several weak ones, one domain mostly «نمی‌دانم» (insufficient data).
  function demoFill() {
    let seed = 20261209; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const base = { strategy: 3.4, leadership: 3.9, structure: 2.6, culture: 3.6, hr: 2.4, finance: 3.1, sales: 4.3, marketing: 2.2, customer: 4.1, production: 2.9,
      quality: 2.3, inventory: 1.6, procurement: 2.5, maintenance: 1.9, rnd: 1.7, bpm: 1.8, it: 3.0, data: 2.0, ai: 1.3, risk: 2.6 };
    const dkRate = { ai: 0.8, maintenance: 0.62, risk: 0.2, marketing: 0.16 };
    state = fresh(); state.intake = Object.assign({ industry: "furniture", productionType: "mto", employees: "10-49", role: "ceo", targetLevel: "4" }, state.intake); state.demo = true;
    bank.questions.forEach(q => {
      const r = rnd(); if (r < (dkRate[q.category] || 0.08)) { state.answers[q.id] = "dk"; return; }
      const v = (base[q.category] || 2.5) + (rnd() - 0.5) * 2.2;
      const lik = Math.max(1, Math.min(5, Math.round(v)));
      state.answers[q.id] = bank.scales[q.scale].type === "likert5" ? lik : lik - 1;
    });
    state.completedAt = new Date().toISOString(); state.page = 0; save();
  }

  /* ---------- report ---------- */
  let libs = null;
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); });
  function loadLibs() {
    if (!libs) libs = Promise.all([window.LX360DeepReport ? 0 : loadScript("/assets/v2/360/deep-report.js?v=2"), window.LX360DeepCharts ? 0 : loadScript("/assets/v2/360/deep-charts.js?v=2"),
      window.echarts ? 0 : loadScript("/assets/vendor/echarts/echarts.min.js").catch(() => 0)]);
    return libs;
  }
  const faDate = iso => { try { return new Date(iso).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }); } catch (e) { return ""; } };
  function reportView() {
    setTimeout(mountReport, 0);
    return `<div class="dr-loading" aria-busy="true"><p>در حال آماده‌سازی گزارش…</p></div>`;
  }
  function mountReport() {
    loadLibs().then(() => {
      const R = E.compute(bank, cfg, state.intake, state.answers);
      const out = window.LX360DeepReport.render(R, { activatedFor: activation ? A.mask(activation.mobile) : "", founder: !activation, demo: state.demo, weights: cfg.domainWeights, orgName: state.intake.orgName, date: faDate(state.completedAt) });
      view.innerHTML = out.html;
      window.LX360DeepCharts.mountAll(view, R, out.derived);
    }).catch(() => { view.innerHTML = `<div class="x-card"><p>بارگذاری گزارش ممکن نشد. صفحه را دوباره بارگذاری کنید.</p></div>`; });
  }
  // print: open every domain section so the PDF is complete, then let charts fit the A4 width
  window.addEventListener("beforeprint", () => { view.querySelectorAll("details.dr-dom,details.dr-more").forEach(d => { d.dataset.wasOpen = d.open ? "1" : ""; d.open = true; }); });
  window.addEventListener("afterprint", () => { view.querySelectorAll("details.dr-dom,details.dr-more").forEach(d => { d.open = d.dataset.wasOpen === "1"; }); });
  }
})();
