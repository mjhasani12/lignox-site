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
  const INCLUDED = ["۲۴۰ سؤال در ۲۰ حوزه سازمانی؛ پاسخ «نمی‌دانم» صفر حساب نمی‌شود", "خلاصه مدیریتی یک‌صفحه‌ای: امتیاز کلی، سطح بلوغ، سه قوت، سه ضعف و سه اقدام نخست", "تحلیل عملی هر حوزه: وضعیت فعلی، ریشهٔ احتمالی، اثر بر کسب‌وکار، گام‌های عملی با مسئول و هفته، و شاخص پیگیری",
    "۹ نمودار: امتیاز کلی، نیم‌رخ راداری ۲۰ حوزه، فاصله تا هدف، توزیع سطوح بلوغ، نقشه حرارتی حوزه × بُعد، کامل بودن داده، ماتریس اولویت، گراف وابستگی حوزه‌ها و گانت ۹۰ روزه",
    "موانع بحرانی با شدت، و فرضیه‌های ریشه‌ای با شماره پرسش‌های شاهد", "اقدامات اولویت‌دار با مسئول، بازه زمانی و گام اول", "جدول شاخص‌های پایش با جهت مطلوب و مسئول", "گزارش حدود ۲۰ صفحه A4، قابل ذخیره به PDF"];
  function gateView(err, cfg, site) {
    const tg = (site && site.botUrl) || (cfg && (cfg.botUrl || cfg.telegramBot)) || "https://t.me/";
    const price = (site && site.deepPrice) || "۲٬۹۵۰٬۰۰۰ تومان";
    return `<div class="dg" role="region" aria-labelledby="gateTitle">
      <div class="dg-main">
        <h2 class="dg-title" id="gateTitle">ارزیابی تخصصی Deep <span>— ۲۴۰ سؤال — <b class="dg-price" data-deep-price>${esc(price)}</b></span></h2>
        <p class="dg-meta"><span>۲۰ حوزه سازمانی</span><span>۹ نمودار تحلیلی</span><span>نقشه راه ۹۰ روزه</span></p>
        <p class="dg-lede">تحلیل عمیق سازمان با گزارش تصویری و نقشه راه ۹۰ روزه. فعال‌سازی پس از پرداخت کارت‌به‌کارت و دریافت کد فعال‌سازی انجام می‌شود.</p>
        <h3 class="dg-h3">در گزارش Deep</h3>
        <ul class="dg-inc">${INCLUDED.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
        ${window.LX360Site ? `<div class="lx-cmp-wrap dg-cmp">${window.LX360Site.compareTable({ compact: true, price: esc(price), caption: "Scan رایگان در برابر Deep" })}</div>` : ""}
      </div>
      <form class="dg-act" id="dgForm" onsubmit="return false" novalidate>
        <div class="dg-buy"><h3 class="dg-h3">اعتبار Deep ندارید؟</h3><p class="dg-help">پرداخت کارت‌به‌کارت <b data-deep-price>${esc(price)}</b>، ارسال رسید در تلگرام و دریافت کد.</p>
        <button class="btn lx-btn-deep dg-submit" type="button" data-deep-buy aria-haspopup="dialog">خرید اعتبار Deep</button></div>
        <h3 class="dg-h3" id="activate" tabindex="-1">کد فعال‌سازی دارید؟</h3>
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
    const site = window.LX360Site ? window.LX360Site.config().catch(() => null) : Promise.resolve(null);
    const key = fetch(DATA + "deep-pubkey.json").then(r => r.json()).catch(() => null);
    Promise.all([key, site]).then(([cfg, sc]) => {
      view.innerHTML = gateView(err, cfg, sc);
      if (location.hash === "#activate" && !err) { const ta = document.getElementById("dgCode"); if (ta) { ta.scrollIntoView({ block: "center" }); ta.focus(); } }
    });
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
  const newId = () => "D-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  const scanLead = () => { try { const s = JSON.parse(localStorage.getItem(SCAN_KEY)); const L = (s && s.lead) || {}; return { name: L.name || "", org: L.org || "", mobile: L.mobile || "" }; } catch (e) { return {}; } };
  const fresh = () => ({ v: 1, assessmentId: newId(), createdAt: new Date().toISOString(), intake: Object.assign({}, scanIntake()), lead: Object.assign({ consent: false }, scanLead()), answers: {}, page: -1, completedAt: null, demo: false });
  const CONSENT_TEXT = "اطلاعات و پاسخ‌های شما برای پیگیری و مشاوره برای تیم LignoX ارسال می‌شود.";
  const faToEn = v => String(v || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\s-]/g, "");
  const validMobile = v => /^(\+?[1-9]\d{9,14}|0?9\d{9})$/.test(faToEn(v));
  /** POST the completed Deep assessment for the founder's consulting follow-up — only with consent; never blocks the report. */
  function submitDeep() {
    const L = state.lead || {};
    if (!window.LX360Site || state.demo || !state.completedAt || L.consent !== true) return;
    let R = null; try { R = E.compute(bank, cfg, state.intake, state.answers); } catch (e) { R = null; }
    const doms = {}; ((R && R.domains) || []).forEach(d => { doms[d.id] = d.enough ? d.score : null; });
    window.LX360Site.submit({ type: "deep", assessmentId: state.assessmentId, intake: state.intake, lead: { name: L.name || "", org: L.org || state.intake.orgName || "", mobile: faToEn(L.mobile) },
      answers: state.answers, summary: R ? { overall: R.overall.score, maturityLevel: R.overall.maturity ? R.overall.maturity.level : null, domains: doms,
        blockers: R.blockers.filter(b => b.confirmed).map(b => b.text), completeness: { valid: R.completeness.valid, total: R.completeness.total, dontKnow: R.completeness.dontKnow } } : null,
      modelVersion: cfg.version, completedAt: state.completedAt, consent: true, consentText: CONSENT_TEXT, consentAt: L.consentAt || null, source: location.origin + "/360/deep/" });
  }

  Promise.all(["question-bank-deep.v1.json", "model-config-deep.v1.json"].map(f => fetch(DATA + f).then(r => { if (!r.ok) throw new Error(f); return r.json(); })))
    .then(([b, c]) => { bank = b; cfg = c; init(); })
    .catch(() => { view.innerHTML = `<div class="x-card"><p>بارگذاری مدل ارزیابی Deep ممکن نشد. اتصال را بررسی کنید و صفحه را دوباره بارگذاری کنید.</p></div>`; });

  const domains = () => bank.domainOrder.filter(d => E.visibleQuestions(bank, state.intake, d).length);
  const visible = () => E.visibleQuestions(bank, state.intake);
  const answeredCount = () => visible().filter(q => state.answers[q.id] !== undefined).length;

  function init() {
    state = load() || fresh();
    if (!state.intake || !Object.keys(state.intake).length) state.intake = Object.assign({}, scanIntake());
    if (!state.assessmentId) state.assessmentId = newId();
    if (!state.lead) state.lead = Object.assign({ consent: false }, scanLead());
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
    else if (act === "saveIntake") { if (!readIntake()) return; state.page = 0; save(); render("domain"); top(); }
    else if (act === "prev") { if (state.page <= 0) { render("intake"); } else { state.page--; save(); render("domain"); } top(); }
    else if (act === "next") { const n = domains().length; if (state.page < n - 1) { state.page++; save(); render("domain"); } else { state.completedAt = new Date().toISOString(); save(); render("report"); submitDeep(); } top(); }
    else if (act === "jump") { state.page = Number(b.dataset.i); save(); render("domain"); top(); }
    else if (act === "report") { state.completedAt = state.completedAt || new Date().toISOString(); save(); render("report"); submitDeep(); top(); }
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
    const L = state.lead || {};
    const fields = INTAKE_KEYS().map(k => { const f = bank.intake[k], v = state.intake[k];
      return `<label class="dp-field"><span>${esc(f.label)}</span><select name="${k}"><option value="">انتخاب کنید</option>${f.options.map(([o, l]) => `<option value="${esc(o)}" ${v === o ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`; }).join("");
    return `<form class="x-card" id="dpIntake" onsubmit="return false">
      <p class="dp-kicker">مرحله ۱ — شناخت سازمان</p><h2 class="dp-h2">اطلاعات پایه</h2>
      <p class="dp-note">نوع تولید یا خدمات تعیین می‌کند کدام حوزه‌ها پرسیده شوند (مثلاً تولید و نگهداری برای کسب‌وکار خدماتی یا بازرگانی حذف می‌شوند).</p>
      <div class="dp-grid">${fields}</div>
      <fieldset class="dp-contact"><legend>اطلاعات تماس <small>(اختیاری؛ فقط برای پیگیری و مشاوره)</small></legend>
        <div class="dp-grid">
          <label class="dp-field"><span>نام و نام خانوادگی</span><input name="leadName" autocomplete="name" maxlength="80" value="${esc(L.name || "")}"/></label>
          <label class="dp-field"><span>شماره موبایل</span><input name="leadMobile" inputmode="tel" dir="ltr" autocomplete="tel" maxlength="20" placeholder="09xx xxx xxxx" value="${esc(L.mobile || "")}" aria-describedby="dpLeadErr"/></label>
          <label class="dp-field"><span>نام شرکت / کارگاه</span><input name="leadOrg" autocomplete="organization" maxlength="80" value="${esc(L.org || state.intake.orgName || "")}"/></label>
        </div>
        <label class="dp-consent"><input type="checkbox" name="leadConsent" aria-describedby="dpConsentNote" ${L.consent ? "checked" : ""}/> <span>مایلم تیم LignoX نتایج این ارزیابی را برای پیگیری و مشاوره دریافت کند.</span></label>
        <p class="dp-note" id="dpConsentNote">${CONSENT_TEXT} بدون این رضایت چیزی ارسال نمی‌شود و گزارش در هر حال روی همین دستگاه ساخته می‌شود.</p>
        <p class="dp-err" id="dpLeadErr" role="alert"></p>
      </fieldset>
      <div class="dp-nav"><span></span><button class="btn btn-primary" data-act="saveIntake">ادامه به پرسش‌ها</button></div></form>`;
  }
  function readIntake() {
    const f = document.getElementById("dpIntake"); if (!f) return true;
    INTAKE_KEYS().forEach(k => { const el = f.elements[k]; if (el && el.value) state.intake[k] = el.value; else delete state.intake[k]; });
    const v = n => (f.elements[n] ? f.elements[n].value.trim() : "");
    const L = { name: v("leadName"), mobile: v("leadMobile"), org: v("leadOrg"), consent: !!(f.elements.leadConsent && f.elements.leadConsent.checked) };
    if (L.org && !state.intake.orgName) state.intake.orgName = L.org;
    const er = document.getElementById("dpLeadErr"), mob = f.elements.leadMobile;
    if (L.consent && (!L.name || !validMobile(L.mobile))) {
      er.textContent = !L.name ? "برای ارسال اطلاعات، نام را وارد کنید؛ یا تیک رضایت را بردارید." : "شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷)؛ یا تیک رضایت را بردارید.";
      const bad = !L.name ? f.elements.leadName : mob; bad.setAttribute("aria-invalid", "true"); bad.focus(); return false;
    }
    if (mob) mob.removeAttribute("aria-invalid"); if (er) er.textContent = "";
    if (L.consent && !(state.lead && state.lead.consent)) L.consentAt = new Date().toISOString(); else if (L.consent) L.consentAt = state.lead.consentAt;
    state.lead = L; return true;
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
  let libs = null, templates = null;
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); });
  function loadLibs() {
    if (!libs) libs = Promise.all([fetch(DATA + "deep-analysis-templates.v1.json").then(r => (r.ok ? r.json() : null)).catch(() => null).then(t => { templates = t; }),window.LX360DeepReport ? 0 : loadScript("/assets/v2/360/deep-report.js?v=4"), window.LX360DeepCharts ? 0 : loadScript("/assets/v2/360/deep-charts.js?v=4"),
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
      const out = window.LX360DeepReport.render(R, { activatedFor: activation ? A.mask(activation.mobile) : "", founder: !activation, demo: state.demo, weights: cfg.domainWeights, templates, rules: cfg.hypothesisRules, orgName: state.intake.orgName, date: faDate(state.completedAt) });
      view.innerHTML = out.html;
      window.LX360DeepCharts.mountAll(view, R, out.derived);
    }).catch(() => { view.innerHTML = `<div class="x-card"><p>بارگذاری گزارش ممکن نشد. صفحه را دوباره بارگذاری کنید.</p></div>`; });
  }
  // print: open every domain section so the PDF is complete, then let charts fit the A4 width
  window.addEventListener("beforeprint", () => { view.querySelectorAll("details.dr-dom,details.dr-more").forEach(d => { d.dataset.wasOpen = d.open ? "1" : ""; d.open = true; }); });
  window.addEventListener("afterprint", () => { view.querySelectorAll("details.dr-dom,details.dr-more").forEach(d => { d.open = d.dataset.wasOpen === "1"; }); });
  }
})();
