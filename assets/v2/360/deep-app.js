/* LignoX 360 Deep — activation gate + questionnaire (one question per screen) + report UI. Client-side only.
 * State is kept in localStorage (lx360.deep.v1) on this device. Scoring: deep-engine.js (deterministic).
 * Access: a signed activation code verified in the browser (deep-activation.js, Ed25519), or the founder preview (?preview=founder).
 * One code = one Deep assessment: when the report is generated the code id is remembered (hashed) as used on this browser;
 *   «ارزیابی جدید» then returns to the activation gate and needs a new code. The founder preview is not affected.
 * On completion the finished report is sent to the LignoX team as a PDF (report-pdf.js, in the background; notice shown to the user).
 */
(() => {
  "use strict";
  const params = new URLSearchParams(location.search);
  const FOUNDER = params.get("preview") === "founder";
  window.LX_DEEP_GATE = FOUNDER;
  const E = window.LX360Deep, fa = E.fa;
  const KEY = "lx360.deep.v1", SCAN_KEY = "lx360.state.v1", DATA = "/assets/v2/360/data/";
  const view = document.getElementById("view");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SEND_NOTE = "";
  const PDF_MODE = params.has("lxpdf");
  let bank, cfg, state;

  const A = window.LX360DeepActivation;
  let activation = null, activationCode = "";
  const loadState = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const INCLUDED = ["۲۴۰ سؤال در ۲۰ حوزه سازمانی؛ پاسخ «نمی‌دانم» صفر حساب نمی‌شود", "خلاصه مدیریتی یک‌صفحه‌ای: امتیاز کلی، سطح بلوغ، سه قوت، سه ضعف و سه اقدام نخست", "تحلیل عملی هر حوزه: وضعیت فعلی، ریشهٔ احتمالی، اثر بر کسب‌وکار، گام‌های عملی با مسئول و هفته، و شاخص پیگیری",
    "۹ نمودار: امتیاز کلی، نیم‌رخ راداری ۲۰ حوزه، فاصله تا هدف، توزیع سطوح بلوغ، نقشه حرارتی حوزه × بُعد، کامل بودن داده، ماتریس اولویت، گراف وابستگی حوزه‌ها و گانت ۹۰ روزه",
    "موانع بحرانی با شدت، و فرضیه‌های ریشه‌ای با شماره پرسش‌های شاهد", "اقدامات اولویت‌دار با مسئول، بازه زمانی و گام اول", "جدول شاخص‌های پایش با جهت مطلوب و مسئول", "موتور راهکار: ریشه‌یابی، پیوند عارضه‌ها، نقشه راه ۳۰ تا ۳۶۵ روزه، ماتریس اثر × تلاش، RACI، شاخص‌ها، ریسک‌ها و پیش‌نیازهای تحول دیجیتال", "گزارش حدود ۳۰ صفحه A4، قابل ذخیره به PDF"];

  /* ---------- reveal on scroll (respects reduced motion) ---------- */
  function reveal(scope) {
    const els = (scope || document).querySelectorAll(".lx-rv:not(.in)");
    if (reduced || !("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach(e => io.observe(e));
  }

  function gateView(err, pk, site) {
    const tg = (site && site.botUrl) || (pk && (pk.botUrl || pk.telegramBot)) || "https://t.me/";
    const price = (site && site.deepPrice) || "۲٬۹۵۰٬۰۰۰ تومان";
    return `<div class="dg lx-rv" role="region" aria-labelledby="gateTitle">
      <div class="dg-main">
        <p class="dg-kicker" dir="ltr">LIGNOX 360 · DEEP</p>
        <h2 class="dg-title" id="gateTitle">ارزیابی تخصصی Deep <span>۲۴۰ سؤال · <b class="dg-price" data-deep-price>${esc(price)}</b></span></h2>
        <p class="dg-meta"><span>۲۰ حوزه سازمانی</span><span>۹ نمودار تحلیلی</span><span>نقشه راه ۹۰ روزه</span></p>
        <p class="dg-lede">تحلیل عمیق سازمان با گزارش تصویری و نقشه راه ۹۰ روزه. فعال‌سازی پس از پرداخت کارت‌به‌کارت و دریافت کد فعال‌سازی انجام می‌شود؛ هر کد برای یک ارزیابی است.</p>
        <h3 class="dg-h3">در گزارش Deep</h3>
        <ul class="dg-inc">${INCLUDED.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
        ${window.LX360Site ? `<div class="lx-cmp-wrap dg-cmp">${window.LX360Site.compareTable({ compact: true, price: esc(price), caption: "Scan رایگان در برابر Deep" })}</div>` : ""}
      </div>
      <form class="dg-act" id="dgForm" onsubmit="return false" novalidate>
        <div class="dg-buy"><p class="dg-buy-k">اعتبار Deep</p><p class="dg-buy-p" data-deep-price>${esc(price)}</p><p class="dg-help">پرداخت کارت‌به‌کارت، ارسال رسید در تلگرام و دریافت کد.</p>
        <button class="btn lx-btn-deep dg-submit" type="button" data-deep-buy aria-haspopup="dialog">خرید اعتبار Deep</button></div>
        <h3 class="dg-h3" id="activate" tabindex="-1">کد فعال‌سازی دارید؟</h3>
        <label for="dgCode" class="dg-lab">کد فعال‌سازی</label>
        <textarea id="dgCode" name="code" rows="3" dir="ltr" spellcheck="false" autocomplete="off" autocapitalize="off" aria-describedby="dgErr dgHelp" ${err ? 'aria-invalid="true"' : ""}></textarea>
        <p class="dg-help" id="dgHelp">کد را کامل و همان‌طور که دریافت کرده‌اید جای‌گذاری کنید. بررسی کد در همین مرورگر انجام می‌شود.</p>
        <p class="dg-err" id="dgErr" role="alert">${err ? esc(err) : ""}</p>
        <button class="btn btn-primary dg-submit" type="button" data-act="activate">فعال‌سازی Deep</button>
        <div class="dg-links"><a href="${esc(tg)}" target="_blank" rel="noopener">دریافت کد از ربات تلگرام</a><a href="/contact/">تماس برای پرداخت و فعال‌سازی</a><a href="/360/">شروع با Scan رایگان</a></div>
      </form></div>`;
  }
  function showGate(err, code) {
    const site = window.LX360Site ? window.LX360Site.config().catch(() => null) : Promise.resolve(null);
    const key = fetch(DATA + "deep-pubkey.json").then(r => r.json()).catch(() => null);
    Promise.all([key, site]).then(([pk, sc]) => {
      view.innerHTML = gateView(err, pk, sc); reveal(view);
      if (code) { const ta = document.getElementById("dgCode"), b = view.querySelector("[data-act=activate]"); if (ta) { ta.value = code; ta.removeAttribute("aria-invalid"); } if (b) b.textContent = "تلاش دوباره"; }
      if ((location.hash === "#activate" || err) ) { const ta = document.getElementById("dgCode"); if (ta && location.hash === "#activate") { ta.scrollIntoView({ block: "center" }); ta.focus(); } }
    });
  }
  /** Is this verified code usable here? The server binds a code to the first device that claims it (fail closed when offline).
   *  A used code may only re-open the report of the assessment it paid for, on the same device. */
  async function admit(r) {
    if (!r || !r.ok) return { ok: false };
    const s = loadState(), mine = !!(s && s.codeId === r.payload.id);
    const c = await A.claim(r.code, mine ? s.assessmentId : "");
    const done = mine && !!s.completedAt;
    if (c.ok) {
      if (A.isConsumed && (await A.isConsumed(r.payload.id))) { // completed here before server binding existed: sync it, report only
        A.consumeRemote(r.code, mine ? s.assessmentId : "");
        return done ? { ok: true, reportOnly: true } : { ok: false, error: "consumed", message: A.MSG.claimed };
      }
      return { ok: true };
    }
    if (c.error === "consumed" && c.sameDevice && done) return { ok: true, reportOnly: true };
    return { ok: false, error: c.error === "offline" ? "offline" : "consumed", message: c.message || A.MSG.claimed };
  }
  function onGateClick(e) {
    const b = e.target.closest("[data-act=activate]"); if (!b || window.LX_DEEP_GATE) return;
    const ta = document.getElementById("dgCode"), er = document.getElementById("dgErr");
    if (!ta.value.trim()) { er.textContent = "کد فعال‌سازی را وارد کنید."; ta.setAttribute("aria-invalid", "true"); ta.focus(); return; }
    b.disabled = true; b.textContent = "در حال بررسی…";
    b.textContent = "در حال بررسی و ثبت کد…";
    A.verify(ta.value).then(async r => {
      const ad = r.ok ? await admit(r) : { ok: false };
      if (r.ok && ad.ok) { A.store(r); activation = r.payload; activationCode = r.code; window.LX_DEEP_GATE = true; view.removeEventListener("click", onGateClick); boot(); }
      else {
        er.textContent = r.ok ? ad.message || A.MSG.claimed : r.message;
        if (ad.error === "offline") ta.removeAttribute("aria-invalid"); else ta.setAttribute("aria-invalid", "true");
        b.disabled = false; b.textContent = ad.error === "offline" ? "تلاش دوباره" : "فعال‌سازی Deep"; (ad.error === "offline" ? b : ta).focus();
      }
    });
  }
  if (window.LX_DEEP_GATE) boot();
  else {
    view.innerHTML = `<p class="dr-loading">در حال بررسی دسترسی…</p>`;
    view.addEventListener("click", onGateClick);
    const go = async r => {
      const ad = r && r.ok ? await admit(r) : { ok: false };
      if (ad.ok) { activation = r.payload; activationCode = r.code; window.LX_DEEP_GATE = true; view.removeEventListener("click", onGateClick); boot(); }
      else if (ad.error === "offline") showGate(ad.message, r.code); // keep the stored code; the user retries
      else { if (ad.error === "consumed") A.clear(); showGate(ad.error === "consumed" ? ad.message : r && !r.ok && r.error !== "config" ? r.message : ""); }
    };
    if (A) A.current().then(go, () => go(null)); else showGate("");
  }

  function boot() {

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ } };
  const scanState = () => { try { return JSON.parse(localStorage.getItem(SCAN_KEY)) || {}; } catch (e) { return {}; } };
  const scanIntake = () => { const I = scanState().intake || {}; const o = {}; Object.keys(I).forEach(k => { if (k !== "monthlyOrders") o[k] = Array.isArray(I[k]) ? I[k].slice() : I[k]; }); return o; };
  const newId = () => "D-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  const scanLead = () => { const L = scanState().lead || {}; return { name: L.name || "", mobile: L.mobile || "", email: L.email || "", city: L.city || "" }; };
  const fresh = () => ({ v: 2, assessmentId: newId(), createdAt: new Date().toISOString(), intake: scanIntake(), lead: scanLead(), answers: {}, q: -1, completedAt: null, demo: false, codeId: activation ? activation.id : null });
  const faToEn = v => String(v || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\s-]/g, "");
  const validMobile = v => !v || /^(\+?[1-9]\d{9,14}|0?9\d{9})$/.test(faToEn(v));
  const validEmail = v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());
  const leadOut = () => { const L = state.lead || {}, o = {}; if (L.name) o.name = L.name; if (L.mobile) o.mobile = faToEn(L.mobile); if (L.email) o.email = String(L.email).trim(); if (L.city) o.city = L.city; if (state.intake.orgName) o.org = state.intake.orgName; return o; };

  function deepMeta(kind) {
    const L = state.lead || {};
    let R = null; try { R = E.compute(bank, cfg, state.intake, state.answers); } catch (e) { R = null; }
    const doms = {}, names = {}; ((R && R.domains) || []).forEach(d => { doms[d.id] = d.enough ? d.score : null; names[d.id] = d.name; });
    void L;
    return { type: "deep", kind, assessmentId: state.assessmentId, intake: state.intake, lead: leadOut(),
      intakeRows: window.LX360Site && window.LX360Site.intakeRows ? window.LX360Site.intakeRows(bank, state.intake, leadOut()) : [],
      answers: state.answers, summary: R ? { overall: R.overall.score, maturityLevel: R.overall.maturity ? R.overall.maturity.level : null, domains: doms, domainNames: names,
        blockers: R.blockers.filter(b => b.confirmed).map(b => b.text), topIssues: lastSolution && lastSolution.issues ? lastSolution.issues.slice(0, 3).map(i => i.name + ": " + i.title) : [], completeness: { valid: R.completeness.valid, total: R.completeness.total, dontKnow: R.completeness.dontKnow } } : null,
      modelVersion: cfg.version, completedAt: state.completedAt,
      notice: SEND_NOTE, source: location.origin + "/360/deep/", codeId: activation ? activation.id : null, device: activation && A.device ? A.device() : null };
  }
  /** Result + intake as JSON; used when the PDF could not be built. */
  function submitDeep() {
    if (!window.LX360Site || state.demo || !state.completedAt || !activation) return;
    window.LX360Site.submit(deepMeta("contact"));
  }
  /** The finished Deep report as a PDF for the LignoX team — automatic on completion (notice shown on start and intake).
   *  Never for demo data or the founder preview; never blocks or changes the user's view; failures are silent. */
  let pdfBusy = false;
  function scheduleReport() {
    const S = window.LX360Site;
    if (PDF_MODE || pdfBusy || !S || !S.submitReport || !activation || !state || state.demo || !state.completedAt || !state.autoSend) return;
    if (S.reportSent("deep", state.assessmentId, state.completedAt)) return;
    pdfBusy = true;
    const id = state.assessmentId, at = state.completedAt;
    const run = () => (window.LX360Pdf ? Promise.resolve() : loadScript("/assets/v2/360/report-pdf.js?v=1"))
      .then(() => window.LX360Pdf.fromPage("/360/deep/", { margins: [15, 12, 14, 12], title: "LignoX 360 Deep — " + (state.intake.orgName || id) }))
      .then(pdf => (state.assessmentId !== id || state.completedAt !== at ? "stale" : S.submitReport(deepMeta("report"), pdf)))
      .catch(() => "failed")
      .then(r => { pdfBusy = false; if (r === "failed") submitDeep(); });
    setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 5000 }) : run()), 2500);
  }

  Promise.all(["question-bank-deep.v1.json", "model-config-deep.v1.json"].map(f => fetch(DATA + f + "?v=20261211b").then(r => { if (!r.ok) throw new Error(f); return r.json(); })))
    .then(([b, c]) => { bank = b; cfg = c; init(); })
    .catch(() => { view.innerHTML = `<div class="x-card"><p>بارگذاری مدل ارزیابی Deep ممکن نشد. اتصال را بررسی کنید و صفحه را دوباره بارگذاری کنید.</p></div>`; });

  const domains = () => bank.domainOrder.filter(d => E.visibleQuestions(bank, state.intake, d).length);
  /** All visible questions, flattened in domain order (one per screen). */
  const flat = () => domains().flatMap(d => E.visibleQuestions(bank, state.intake, d).map(q => Object.assign({ _d: d }, q)));
  const answeredCount = () => flat().filter(q => state.answers[q.id] !== undefined).length;

  function init() {
    state = loadState();
    // a completed assessment that belongs to another (or no) code is not reopened with a new code
    if (state && activation && (state.demo || (state.completedAt && state.codeId !== activation.id))) state = null;
    if (!state) state = fresh();
    if (!state.intake || !Object.keys(state.intake).length) state.intake = scanIntake();
    normPT(state.intake);
    if (!state.assessmentId) state.assessmentId = newId();
    if (!state.lead) state.lead = scanLead();
    if (activation && !state.completedAt) state.codeId = activation.id;
    if (state.q == null) { // v1 state (one domain per page) -> resume at the first unanswered question
      const qs = flat(); const i = qs.findIndex(q => state.answers[q.id] === undefined);
      state.q = state.page >= 0 || Object.keys(state.answers).length ? (i < 0 ? qs.length - 1 : i) : -1; delete state.page;
    }
    save();
    view.addEventListener("click", onClick);
    view.addEventListener("keydown", onKey);
    syncConsume();
    if (state.completedAt) render("report"); else if (state.q >= 0 && Object.keys(state.answers).length) render("start"); else render("start");
  }
  function top() { const a = document.getElementById("app"); if (a) a.scrollIntoView({ behavior: "auto", block: "start" }); }
  function render(v) {
    if (v === "start") view.innerHTML = startView();
    else if (v === "intake") { view.innerHTML = intakeView(); bindIntake(); }
    else if (v === "question") { view.innerHTML = questionView(); bindQuestion(); }
    else if (v === "report") view.innerHTML = reportView();
    reveal(view);
  }
  function complete() {
    state.completedAt = new Date().toISOString(); state.autoSend = !state.demo; state.q = Math.max(0, state.q);
    if (activation && !state.demo) { state.codeId = activation.id; A.consume(activation.id); state.consumeSync = "pending"; }
    save(); syncConsume(); render("report"); top();
  }

  /** Tell the server this code is used (the report relay does it too). Retried on later visits until it succeeds. */
  function syncConsume() {
    if (!activation || !activationCode || !state || !state.completedAt || state.demo || state.consumeSync !== "pending" || PDF_MODE) return;
    const id = state.assessmentId;
    A.consumeRemote(activationCode, id).then(j => { if (j && (j.ok || j.error === "not_bound") && state.assessmentId === id) { state.consumeSync = "done"; save(); } });
  }

  function onClick(e) {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const act = b.dataset.act;
    if (act === "intake") { render("intake"); top(); }
    else if (act === "resume") { const qs = flat(); if (state.q >= qs.length) state.q = qs.length - 1; if (state.q < 0) { const i = qs.findIndex(q => state.answers[q.id] === undefined); state.q = i < 0 ? 0 : i; } save(); render("question"); top(); focusQ(); }
    else if (act === "new") {
      if (activation) {
        if (!confirm("هر کد فعال‌سازی برای یک ارزیابی است. برای ارزیابی جدید به کد جدید نیاز دارید و گزارش فعلی از این صفحه پاک می‌شود؛ اگر لازم است، اول آن را ذخیره کنید. ادامه می‌دهید؟")) return;
        A.clear(); try { localStorage.removeItem(KEY); } catch (er) { /* noop */ }
        location.replace("/360/deep/#activate"); location.reload();
        return;
      }
      if (!confirm("پاسخ‌های ذخیره‌شده Deep پاک شوند و ارزیابی جدید آغاز شود؟")) return; state = fresh(); save(); render("intake"); top();
    }
    else if (act === "demo") { if (activation) return; demoFill(); render("report"); top(); }
    else if (act === "prev") { if (state.q <= 0) { state.q = -1; save(); render("intake"); } else { state.q--; save(); render("question"); } top(); }
    else if (act === "next") next();
    else if (act === "print") { window.dispatchEvent(new Event("beforeprint")); if (window.LX360DeepCharts) window.LX360DeepCharts.resize(); setTimeout(() => window.print(), 60); }
  }
  function next() {
    const qs = flat(), q = qs[state.q];
    if (q && state.answers[q.id] === undefined) { const er = document.getElementById("dqErr"); if (er) { er.textContent = "یکی از گزینه‌ها را انتخاب کنید؛ اگر پاسخ را نمی‌دانید «نمی‌دانم» را بزنید."; const f = view.querySelector(".dq-opt input"); if (f) f.focus(); } return; }
    if (state.q < qs.length - 1) { state.q++; save(); render("question"); focusQ(); return; }
    const miss = qs.findIndex(x => state.answers[x.id] === undefined);
    if (miss >= 0) { state.q = miss; save(); render("question"); focusQ(); const er = document.getElementById("dqErr"); if (er) er.textContent = "این پرسش هنوز پاسخ ندارد."; return; }
    complete();
  }
  function onKey(e) {
    if (!view.querySelector(".dq") || e.target.closest("textarea,select,input[type=text]")) return;
    const k = "۱۲۳۴۵۶".indexOf(e.key) >= 0 ? "۱۲۳۴۵۶".indexOf(e.key) + 1 : Number(e.key);
    if (k >= 1 && k <= 6 && !e.ctrlKey && !e.metaKey && !e.altKey) { const ins = view.querySelectorAll(".dq-opt:not(.dq-x) input"); if (ins[k - 1]) { ins[k - 1].checked = true; ins[k - 1].dispatchEvent(new Event("change", { bubbles: true })); ins[k - 1].focus(); e.preventDefault(); } }
    else if (e.key === "Enter" && e.target.matches && e.target.matches(".dq-opt input")) { e.preventDefault(); next(); }
  }
  const focusQ = () => { const h = document.getElementById("dqText"); if (h) h.focus({ preventScroll: false }); };

  /* ---------- start ---------- */
  function startView() {
    const n = answeredCount(), tot = flat().length, has = n > 0 && !state.completedAt;
    return `<div class="x-card dp-start lx-rv">
      <p class="dp-kicker">${activation ? "LignoX 360 Deep · فعال‌شده" : "پیش‌نمایش بنیان‌گذار · LignoX 360 Deep"}</p>
      <h2 class="dp-h2">${has ? "ارزیابی قبلی شما ذخیره شده است" : "ارزیابی عمیق ۲۰ حوزه سازمانی"}</h2>
      <p>${has ? `${fa(n)} از ${fa(tot)} پرسش پاسخ داده شده است؛ از همان پرسشی که متوقف شدید ادامه دهید.` : `${fa(tot)} پرسش در ${fa(domains().length)} حوزه؛ در هر صفحه یک پرسش. پاسخ «نمی‌دانم» امتیاز صفر نمی‌گیرد و از محاسبه کنار گذاشته می‌شود. پاسخ‌ها در مرورگر همین دستگاه ذخیره می‌شوند.`}</p>
      ${!has && Object.keys(state.intake).length ? `<p class="dp-note">اطلاعات پایه از Scan قبلی همین دستگاه بارگذاری شد؛ می‌توانید آن را ویرایش کنید.</p>` : ""}
      ${activation ? `<p class="x-send-note">${esc(SEND_NOTE)}</p>` : ""}
      <div class="dp-actions">
        ${has ? `<button class="btn btn-primary" data-act="resume">ادامه ارزیابی قبلی</button>` : `<button class="btn lx-btn-deep" data-act="intake">شروع ارزیابی Deep</button>`}
        ${has ? `<button class="btn btn-ghost dp-ghost" data-act="intake">بازبینی اطلاعات پایه</button>` : ""}
        ${!activation ? `<button class="btn btn-ghost dp-ghost" data-act="demo">پر کردن با داده نمایشی (فقط پیش‌نمایش بنیان‌گذار)</button>` : ""}
      </div></div>`;
  }

  /* ---------- intake: same fields, labels, order, validation and markup as the free Scan (app.js) ---------- */
  const REQ = ["industry", "employees", "productionType", "software", "role"];
  /* productionType: multi-select (intake.productionTypes); intake.productionType stays the single scoring key with the highest model weight */
  const PT_MAP = { mto: "mto", eto: "mto", ato: "mto", mts: "mts", batch: "mts", continuous: "mts", project: "project", contract: "project", install: "project", trade: "trade", aftersales: "service", service: "service" };
  const PT_W = { mto: 85, project: 65, mts: 60, trade: 40, service: 20 };
  const ptList = I => (I && Array.isArray(I.productionTypes) && I.productionTypes.length ? I.productionTypes : I && I.productionType ? [I.productionType] : []);
  const ptScoreKey = list => list.map(v => PT_MAP[v] || v).filter(k => PT_W[k] != null).sort((a, b) => PT_W[b] - PT_W[a])[0];
  const normPT = I => { if (I && I.productionType && !(Array.isArray(I.productionTypes) && I.productionTypes.length)) I.productionTypes = [I.productionType]; return I; };
  function productionTypeField() {
    const f = bank.intake.productionType, sel = ptList(state.intake);
    return `<fieldset class="x-field x-wide x-pt"><legend>${esc(f.label)} <i aria-hidden="true">*</i> <small>(چند گزینه را می‌توانید انتخاب کنید)</small></legend><div class="x-checks">${f.options.map(([v, l]) =>
      `<label class="x-chk"><input type="checkbox" name="productionTypes" value="${esc(v)}" ${sel.includes(v) ? "checked" : ""}/> <span>${esc(l)}</span></label>`).join("")}</div></fieldset>`;
  }
  const SW_RANK = ["none", "excel", "accounting", "specialized", "erp"];
  function field(key, required) {
    const f = bank.intake[key], val = state.intake[key]; if (!f) return "";
    if (f.multi) {
      const sel = val || [];
      return `<fieldset class="x-field x-wide"><legend>${esc(f.label)}</legend><div class="x-checks">${f.options.map(([v, l]) =>
        `<label class="x-chk"><input type="checkbox" name="${key}" value="${esc(v)}" ${sel.includes(v) ? "checked" : ""}/> <span>${esc(l)}</span></label>`).join("")}</div>
        <p class="x-hint">فقط قابلیت‌هایی را انتخاب کنید که بدون آن‌ها نرم‌افزار برایتان قابل قبول نیست. این انتخاب در «تناسب LignoX» صادقانه لحاظ می‌شود.</p></fieldset>`;
    }
    return `<label class="x-field"><span>${esc(f.label)}${required ? ' <i aria-hidden="true">*</i>' : ' <small>(اختیاری)</small>'}</span>
      <select name="${key}" ${required ? "required" : ""}><option value="">انتخاب کنید</option>${f.options.map(([v, l]) => `<option value="${esc(v)}" ${val === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  }
  function softwareField() {
    const f = bank.intake.software, sel = state.intake.softwareList || (state.intake.software ? [state.intake.software] : []);
    return `<fieldset class="x-field x-wide"><legend>${esc(f.label)} <i aria-hidden="true">*</i> <small>(چند گزینه را می‌توانید انتخاب کنید)</small></legend><div class="x-checks">${f.options.map(([v, l]) =>
      `<label class="x-chk"><input type="checkbox" name="softwareList" value="${esc(v)}" ${sel.includes(v) ? "checked" : ""}/> <span>${esc(l)}</span></label>`).join("")}</div></fieldset>`;
  }
  function levelHelp() {
    return `<details class="x-field x-wide x-levels" open><summary>هر سطح بلوغ یعنی چه؟</summary><dl>
      <div><dt>سطح ۲ — ابتدایی اما پایدار</dt><dd>کارهای اصلی تکرار می‌شوند و اطلاعات پایه ثبت می‌شود، اما روش کار هنوز به افراد وابسته است و داده‌ها پراکنده‌اند.</dd></div>
      <div><dt>سطح ۳ — استانداردشده</dt><dd>فرایندهای اصلی مستند شده‌اند و همه یکسان اجرا می‌کنند؛ داده‌ها در سیستم ثبت می‌شوند و بین واحدها قابل اتکا هستند.</dd></div>
      <div><dt>سطح ۴ — مدیریت‌شده و داده‌محور</dt><dd>تصمیم‌ها با شاخص‌های اندازه‌گیری‌شده گرفته می‌شوند و انحراف از برنامه به‌موقع دیده و پیگیری می‌شود.</dd></div>
      <div><dt>سطح ۵ — بهینه و هوشمند</dt><dd>بهبود مستمر بر پایهٔ داده انجام می‌شود و برنامه‌ریزی، هشدارها و گزارش‌ها تا حد زیادی یکپارچه و خودکار هستند.</dd></div>
    </dl><p class="x-hint">اگر مطمئن نیستید، سطح ۳ نقطهٔ شروع واقع‌بینانه‌ای برای ۱۲ ماه است.</p></details>`;
  }
  function intakeView() {
    const L = state.lead || {};
    return `<form class="x-card dp-intake lx-rv" id="intakeForm" novalidate>
      <div class="x-head"><p class="kicker">مرحله ۱ — شناخت سازمان</p><h2 class="h2s">اطلاعات پایه سازمان</h2>
      <p class="muted mt8">سؤال‌ها بر اساس این اطلاعات انتخاب می‌شوند؛ برای نمونه، سازمان خدماتی سؤال ماشین‌آلات دریافت نمی‌کند.</p>
      ${activation ? `<p class="x-send-note">${esc(SEND_NOTE)}</p>` : ""}</div>
      <div class="x-grid">
        <label class="x-field"><span>نام سازمان <small>(اختیاری؛ فقط روی گزارش شما)</small></span><input name="orgName" type="text" maxlength="80" autocomplete="organization" value="${esc(state.intake.orgName || "")}"/></label>
        ${field("industry", true)}${field("businessType")}${field("employees", true)}${field("branches")}${field("units")}${productionTypeField()}${field("role", true)}${softwareField()}${field("targetLevel")}${levelHelp()}
        <label class="x-field x-wide"><span>مهم‌ترین دغدغه سازمان <small>(اختیاری)</small></span><textarea name="concern" rows="2" maxlength="400">${esc(state.intake.concern || "")}</textarea></label>
        ${field("criticalNeeds")}
      </div>
      <fieldset class="dp-contact"><legend>اطلاعات تماس</legend>
        <div class="x-grid">
          <label class="x-field"><span>نام و نام خانوادگی</span><input name="leadName" autocomplete="name" maxlength="80" value="${esc(L.name || "")}"/></label>
          <label class="x-field"><span>شماره موبایل</span><input name="leadMobile" inputmode="tel" dir="ltr" autocomplete="tel" maxlength="20" placeholder="09xx xxx xxxx" value="${esc(L.mobile || "")}" aria-describedby="dpLeadErr"/></label>
          <label class="x-field"><span>ایمیل</span><input name="leadEmail" type="email" dir="ltr" autocomplete="email" maxlength="120" value="${esc(L.email || "")}" aria-describedby="dpLeadErr"/></label>
          <label class="x-field"><span>استان و شهر</span><input name="leadCity" autocomplete="address-level2" maxlength="60" value="${esc(L.city || "")}"/></label>
        </div>
        <p class="dp-err" id="dpLeadErr" role="alert"></p>
      </fieldset>
      <p class="x-err" id="intakeErr" role="alert" hidden></p>
      <div class="actions dp-nav"><span></span><button class="btn btn-primary" type="submit">ادامه به پرسش‌ها</button></div>
    </form>`;
  }
  function readIntakeForm(form) {
    const fd = new FormData(form), o = {};
    for (const k of Object.keys(bank.intake)) { if (k === "software" || k === "productionType" || k === "monthlyOrders") continue; if (bank.intake[k].multi) o[k] = fd.getAll(k); else { const v = fd.get(k); if (v) o[k] = v; } }
    const pt = fd.getAll("productionTypes"); if (pt.length) { o.productionTypes = pt; o.productionType = ptScoreKey(pt); }
    const sw = fd.getAll("softwareList"); if (sw.length) { o.softwareList = sw; o.software = sw.slice().sort((a, b) => SW_RANK.indexOf(b) - SW_RANK.indexOf(a))[0]; }
    ["orgName", "concern"].forEach(k => { const v = (fd.get(k) || "").trim(); if (v) o[k] = v; });
    return o;
  }
  function readLead(form) {
    const v = n => (form.elements[n] ? form.elements[n].value.trim() : "");
    return { name: v("leadName"), mobile: v("leadMobile"), email: v("leadEmail"), city: v("leadCity") };
  }
  function bindIntake() {
    const form = document.getElementById("intakeForm");
    form.addEventListener("change", () => { state.intake = readIntakeForm(form); const L = readLead(form); state.lead = Object.assign({}, state.lead, L); save(); const er = document.getElementById("intakeErr"); if (er) er.hidden = true; });
    form.addEventListener("submit", e => {
      e.preventDefault(); state.intake = readIntakeForm(form); save();
      const miss = REQ.filter(k => !state.intake[k]);
      const err = document.getElementById("intakeErr");
      if (miss.length) { err.hidden = false; err.textContent = "لطفاً این موارد را انتخاب کنید: " + miss.map(k => bank.intake[k].label).join("، "); (form.querySelector(`[name=${miss[0] === "software" ? "softwareList" : miss[0] === "productionType" ? "productionTypes" : miss[0]}]`) || form).focus(); return; }
      err.hidden = true;
      const L = readLead(form), er = document.getElementById("dpLeadErr");
      if (!validMobile(L.mobile) || !validEmail(L.email)) {
        er.textContent = !validMobile(L.mobile) ? "شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷)؛ می‌توانید آن را خالی بگذارید." : "نشانی ایمیل معتبر نیست؛ می‌توانید آن را خالی بگذارید.";
        const bad = !validMobile(L.mobile) ? form.elements.leadMobile : form.elements.leadEmail; bad.setAttribute("aria-invalid", "true"); bad.focus(); return;
      }
      ["leadName", "leadMobile", "leadEmail"].forEach(n => form.elements[n].removeAttribute("aria-invalid")); er.textContent = "";
      state.lead = L;
      const qs = flat(); if (state.q < 0 || state.q >= qs.length) { const i = qs.findIndex(q => state.answers[q.id] === undefined); state.q = i < 0 ? 0 : i; }
      save(); render("question"); top(); focusQ();
    });
  }

  /* ---------- one question per screen ---------- */
  function optionsFor(q) {
    const sc = bank.scales[q.scale];
    return sc.type === "likert5" ? sc.labels.map((l, i) => [i + 1, l]) : sc.options.map((o, i) => [i, o.label]);
  }
  function questionView() {
    const qs = flat(), ds = domains(); state.q = Math.max(0, Math.min(state.q, qs.length - 1));
    const q = qs[state.q], D = bank.domains[q._d], k = ds.indexOf(q._d);
    const inDom = qs.filter(x => x._d === q._d), j = inDom.findIndex(x => x.id === q.id);
    const a = state.answers[q.id], name = "a_" + q.id, n = answeredCount(), last = state.q === qs.length - 1;
    const opts = optionsFor(q).map(([v, l], i) => `<label class="dq-opt"><input type="radio" name="${name}" value="${v}" ${String(a) === String(v) ? "checked" : ""}/><span><b class="dq-k" aria-hidden="true">${fa(i + 1)}</b>${esc(l)}</span></label>`).join("");
    const extra = `<label class="dq-opt dq-x"><input type="radio" name="${name}" value="dk" ${a === "dk" ? "checked" : ""}/><span>نمی‌دانم</span></label>` +
      (q.allowNotApplicable ? `<label class="dq-opt dq-x"><input type="radio" name="${name}" value="na" ${a === "na" ? "checked" : ""}/><span>موضوعیت ندارد</span></label>` : "");
    return `<div class="x-card dq" id="dq">
      <div class="dq-top">
        <p class="dq-dom"><span class="dq-dom-k">حوزه ${fa(k + 1)} از ${fa(ds.length)}</span><span class="dq-dom-n">${esc(D.name)}</span>${D.en ? `<small dir="ltr" lang="en">${esc(D.en)}</small>` : ""}</p>
        <div class="dp-prog" role="progressbar" aria-label="پیشرفت ارزیابی" aria-valuemin="0" aria-valuemax="${qs.length}" aria-valuenow="${state.q + 1}" aria-valuetext="پرسش ${fa(state.q + 1)} از ${fa(qs.length)}"><i style="width:${((state.q + 1) / qs.length) * 100}%"></i></div>
        <p class="dp-meta"><span>پرسش <b>${fa(state.q + 1)}</b> از ${fa(qs.length)}</span><span>${fa(j + 1)} از ${fa(inDom.length)} در این حوزه · ${fa(n)} پاسخ ذخیره شده</span></p>
      </div>
      <h2 class="dq-h">${esc(D.name)}</h2>
      <form id="dqForm" onsubmit="return false">
        <fieldset class="dq-q" aria-describedby="dqSub dqErr"><legend id="dqText" tabindex="-1">${esc(q.text)}</legend>
          ${q.subcategory ? `<p class="dq-sub" id="dqSub">${esc(q.subcategory)}</p>` : `<span id="dqSub" hidden></span>`}
          <div class="dq-opts">${opts}</div><div class="dq-opts dq-xs">${extra}</div>
        </fieldset>
        <p class="dp-err" id="dqErr" role="alert"></p>
      </form>
      <div class="dp-nav dq-nav"><button class="btn btn-ghost dp-ghost" data-act="prev">قبلی</button>
        <span class="dq-save" aria-live="polite"></span>
        <button class="btn ${last ? "lx-btn-deep" : "btn-primary"}" data-act="next">${last ? "پایان و تهیه گزارش" : "بعدی"}</button></div>
      <p class="dq-hint">با کلیدهای ۱ تا ${fa(optionsFor(q).length)} هم می‌توانید پاسخ دهید؛ پاسخ‌ها خودکار ذخیره می‌شوند.</p>
    </div>`;
  }
  function bindQuestion() {
    const f = document.getElementById("dqForm"); if (!f) return;
    let viaPointer = false;
    f.addEventListener("pointerdown", () => { viaPointer = true; });
    f.addEventListener("keydown", () => { viaPointer = false; });
    f.addEventListener("change", e => {
      const t = e.target; if (!t.name || !t.name.startsWith("a_")) return;
      const id = t.name.slice(2), v = t.value; state.answers[id] = v === "dk" || v === "na" ? v : Number(v); state.demo = false; save();
      const er = document.getElementById("dqErr"); if (er) er.textContent = "";
      const s = view.querySelector(".dq-save"); if (s) s.textContent = "ذخیره شد";
      if (viaPointer) { viaPointer = false; setTimeout(() => { if (document.getElementById("dqForm") === f) next(); }, reduced ? 60 : 260); }
    });
  }

  /* ---------- demo (founder preview only) ---------- */
  function demoFill() {
    let seed = 20261209; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const base = { strategy: 3.4, leadership: 3.9, structure: 2.6, culture: 3.6, hr: 2.4, finance: 3.1, sales: 4.3, marketing: 2.2, customer: 4.1, production: 2.9,
      quality: 2.3, inventory: 1.6, procurement: 2.5, maintenance: 1.9, rnd: 1.7, bpm: 1.8, it: 3.0, data: 2.0, ai: 1.3, risk: 2.6 };
    const dkRate = { ai: 0.8, maintenance: 0.62, risk: 0.2, marketing: 0.16 };
    state = fresh(); state.intake = Object.assign({ industry: "furniture", productionType: "mto", productionTypes: ["mto", "eto", "install"], employees: "10-49", role: "ceo", software: "excel", softwareList: ["excel"], targetLevel: "4" }, normPT(state.intake)); state.demo = true;
    bank.questions.forEach(q => {
      const r = rnd(); if (r < (dkRate[q.category] || 0.08)) { state.answers[q.id] = "dk"; return; }
      const v = (base[q.category] || 2.5) + (rnd() - 0.5) * 2.2;
      const lik = Math.max(1, Math.min(5, Math.round(v)));
      state.answers[q.id] = bank.scales[q.scale].type === "likert5" ? lik : lik - 1;
    });
    state.completedAt = new Date().toISOString(); state.q = 0; save();
  }

  /* ---------- report ---------- */
  let libs = null, templates = null, solKB = null;
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); });
  function loadLibs() {
    const J = f => fetch(DATA + f + "?v=20261211b").then(r => (r.ok ? r.json() : null)).catch(() => null);
    if (!libs) libs = Promise.all([J("deep-analysis-templates.v1.json").then(t => { templates = t; }),
      Promise.all([J("solutions-domains.v1.json"), J("solutions-deep.v1.json")]).then(([d, q]) => { solKB = d && q ? { d, q } : null; }),
      window.LX360Solutions ? 0 : loadScript("/assets/v2/360/solution-engine.js?v=1").catch(() => 0),
      window.LX360DeepReport ? 0 : loadScript("/assets/v2/360/deep-report.js?v=7"), window.LX360DeepCharts ? 0 : loadScript("/assets/v2/360/deep-charts.js?v=5"),
      window.echarts ? 0 : loadScript("/assets/vendor/echarts/echarts.min.js").catch(() => 0)]);
    return libs;
  }
  const faDate = iso => { try { return new Date(iso).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }); } catch (e) { return ""; } };
  const optLabel = (k, v) => { const f = bank.intake[k]; const o = f && Array.isArray(f.options) ? f.options.find(x => x[0] === v) : null; return o ? o[1] : ""; };
  function intakeInfo() {
    const I = state.intake || {};
    const sw = (I.softwareList || (I.software ? [I.software] : [])).map(v => optLabel("software", v)).filter(Boolean).join("، ");
    return { industry: optLabel("industry", I.industry), businessType: optLabel("businessType", I.businessType), employees: optLabel("employees", I.employees), branches: optLabel("branches", I.branches), units: optLabel("units", I.units),
      productionType: ptList(I).map(v => optLabel("productionType", v)).filter(Boolean).join("، "), role: optLabel("role", I.role), software: sw, targetLevel: optLabel("targetLevel", I.targetLevel), concern: I.concern || "",
      criticalNeeds: (I.criticalNeeds || []).map(v => optLabel("criticalNeeds", v)).filter(Boolean), contact: leadOut() };
  }
  function reportView() {
    setTimeout(mountReport, 0);
    return `<div class="dr-loading" aria-busy="true"><p>در حال آماده‌سازی گزارش…</p></div>`;
  }
  let lastSolution = null;
  function mountReport() {
    delete document.documentElement.dataset.ready;
    loadLibs().then(() => {
      const R = E.compute(bank, cfg, state.intake, state.answers);
      let solution = null;
      try {
        const S = window.LX360Solutions;
        if (S && solKB) { const given = {}; R.domains.forEach(d => { if (d.status !== "hidden") given[d.id] = d.enough ? d.score : null; });
          solution = S.deep(solKB.q, solKB.d, S.deepRows(R), given, { intake: state.intake, maturityLevel: R.overall.maturity ? R.overall.maturity.level : null, foundationOrder: cfg.foundationOrder, weights: cfg.domainWeights }); }
      } catch (e) { solution = null; }
      lastSolution = solution;
      const out = window.LX360DeepReport.render(R, { solution, activatedFor: activation ? A.mask(activation.mobile) : "", founder: !activation, demo: state.demo, weights: cfg.domainWeights, templates, rules: cfg.hypothesisRules,
        orgName: state.intake.orgName, date: faDate(state.completedAt), assessmentId: state.assessmentId, intake: intakeInfo(), sendNote: activation && !state.demo ? SEND_NOTE : "" });
      view.innerHTML = out.html;
      window.LX360DeepCharts.mountAll(view, R, out.derived);
      setTimeout(() => { document.documentElement.dataset.ready = "1"; }, 600);
      scheduleReport();
    }).catch(() => { view.innerHTML = `<div class="x-card"><p>بارگذاری گزارش ممکن نشد. صفحه را دوباره بارگذاری کنید.</p></div>`; });
  }
  // print: open every domain section so the PDF is complete, then let charts fit the A4 width
  window.addEventListener("beforeprint", () => { view.querySelectorAll("details.dr-dom,details.dr-more").forEach(d => { d.dataset.wasOpen = d.open ? "1" : ""; d.open = true; }); });
  window.addEventListener("afterprint", () => { view.querySelectorAll("details.dr-dom,details.dr-more").forEach(d => { d.open = d.dataset.wasOpen === "1"; }); });
  }
})();
