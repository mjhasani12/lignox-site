/* LignoX 360 — questionnaire UI (client-side only). State is kept in localStorage on this device. */
(() => {
  "use strict";
  const LX = window.LX360, CH = window.LX360Charts, fa = CH.fa, esc = CH.esc;
  const KEY = "lx360.state.v1";
  const DATA = "/assets/v2/360/data/";
  const view = document.getElementById("view");
  const SEC_PER_Q = 15;
  let bank, registry, config, priorConfig, legacyConfig, state, charts = [];
  /* solution knowledge base + engine: loaded lazily when results are shown */
  let solKB = null, solP = null;
  const loadSol = () => solP || (solP = Promise.all([
    Promise.all(["solutions-domains.v1.json", "solutions-scan.v1.json"].map(f => fetch(DATA + f + "?v=20261211b").then(r => (r.ok ? r.json() : null)))),
    window.LX360Solutions ? 0 : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/assets/v2/360/solution-engine.js?v=1"; s.onload = res; s.onerror = rej; document.head.appendChild(s); })
  ]).then(([[d, q]]) => { solKB = d && q ? { d, q } : null; return solKB; }).catch(() => null));
  function scanSolution(r) {
    const S = window.LX360Solutions; if (!S || !solKB || !r) return null;
    const given = {}; Object.values(r.domains || {}).forEach(d => { given[d.id] = d.status === "ok" && Number.isFinite(d.score) ? d.score : null; });
    return S.scan(solKB.q, solKB.d, S.scanRows(LX, bank, state.intake, state.answers), given, { intake: state.intake, maturityLevel: r.maturity ? r.maturity.level : null });
  }

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const save = () => { try { if (state && state.demo) sessionStorage.setItem("lx360.demo", JSON.stringify(state)); else localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ } };
  const fresh = () => ({ v: 1, assessmentId: LX.newAssessmentId(), createdAt: new Date().toISOString(), intake: {}, answers: {}, current: null, completedAt: null, lead: {} });

  if (window.LX360Site) window.LX360Site.price(document);
  let startNow = null, pendingStart = false;
  const SEND_NOTE = "";
  const unfinished = () => !!(state && !state.completedAt && !state.demo && Object.keys(state.answers || {}).length);
  document.getElementById("btnStart").addEventListener("click", e => { e.preventDefault(); e.stopPropagation();
    if (startNow) { if (unfinished()) { view.innerHTML = startCard(); toApp(); } else startNow(); } else { pendingStart = true; view.innerHTML = '<div class="x-card"><p>در حال آماده‌سازی پرسشنامه…</p></div>'; toApp(); } });
  Promise.all(["question-bank.v1.json", "capability-registry.v1.json", "model-config.v3.json", "model-config.v2.json", "model-config.v1.json"].map(f => fetch(DATA + f + "?v=20261211b").then(r => { if (!r.ok) throw new Error(f); return r.json(); })))
    .then(([b, r, c, prior, legacy]) => { bank = b; registry = r; config = c; priorConfig = prior; legacyConfig = legacy; init(); })
    .catch(() => { view.innerHTML = `<div class="x-card"><p>بارگذاری مدل ارزیابی ممکن نشد. اتصال اینترنت را بررسی کنید و صفحه را دوباره باز کنید.</p></div>`; });

  function init() {
    state = load(); if (state) normPT(state.intake);
    if (new URLSearchParams(location.search).get("demo") === "1") { state = demoState(); save(); }
    startNow = () => { if (!state || state.completedAt || state.demo) state = fresh(); save(); go("intake"); };
    if (pendingStart && unfinished()) { view.innerHTML = startCard(); toApp(); }
    else if (pendingStart || location.hash === "#intake") { startNow(); }
    else if (state && state.completedAt) render("results");
    else if (location.hash === "#quiz" && state) render("quiz");
    else view.innerHTML = startCard();
    view.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (!b) return; e.preventDefault(); let to = b.dataset.go;
      if (to === "new") { state = fresh(); to = "intake"; history.replaceState(null, "", "/360/#intake"); }
      else if (to === "intake" && (!state || state.completedAt || state.demo)) { state = fresh(); history.replaceState(null, "", "/360/#intake"); }
      save(); go(to); });
    if (state && state.completedAt) { queueSummary(); scheduleReport(); }
  }
  function toApp() { const app = document.getElementById("app"); if (window.lxLenis) window.lxLenis.scrollTo(app, { offset: -80 }); else app.scrollIntoView({ behavior: "smooth" }); }
  function go(v) { render(v); toApp(); }
  function render(v) {
    charts.forEach(c => c.dispose && c.dispose()); charts = [];
    if (v === "intake") { history.replaceState(null, "", "#intake"); view.innerHTML = intakeView(); bindIntake(); }
    else if (v === "quiz") { history.replaceState(null, "", "#quiz"); renderQuestion(); }
    else if (v === "results") { history.replaceState(null, "", "#results"); renderResults(); }
  }
  const startCard = () => {
    const u = unfinished(), n = u ? Object.keys(state.answers).length : 0;
    return `<div class="x-card x-start"><div><p class="kicker">${u ? "ارزیابی نیمه‌تمام" : "آماده شروع؟"}</p><h2 class="h2s">${u ? `ارزیابی قبلی شما با ${fa(n)} پاسخ ذخیره شده است.` : "حدود ۱۰ تا ۱۵ دقیقه زمان لازم است."}</h2>
    <p class="muted mt8">هر لحظه می‌توانید متوقف شوید؛ پاسخ‌ها روی همین دستگاه ذخیره می‌شوند.</p>
    <p class="x-send-note">${SEND_NOTE}</p></div>
    <div class="actions">${u ? `<button class="btn btn-primary" data-go="quiz" id="btnResumeScan">ادامه ارزیابی قبلی</button><button class="btn btn-ghost" data-go="new">شروع ارزیابی جدید</button>` : `<button class="btn btn-primary" data-go="intake">شروع عارضه‌یابی رایگان</button>`}</div></div>`;
  };

  /* ---------------- intake ---------------- */
  function field(key, required) {
    const f = bank.intake[key], val = state.intake[key];
    if (f.multi) {
      const sel = val || [];
      return `<fieldset class="x-field x-wide"><legend>${esc(f.label)}</legend><div class="x-checks">${f.options.map(([v, l]) =>
        `<label class="x-chk"><input type="checkbox" name="${key}" value="${v}" ${sel.includes(v) ? "checked" : ""}/> <span>${esc(l)}</span></label>`).join("")}</div>
        <p class="x-hint">فقط قابلیت‌هایی را انتخاب کنید که بدون آن‌ها نرم‌افزار برایتان قابل قبول نیست. این انتخاب در «تناسب LignoX» صادقانه لحاظ می‌شود.</p></fieldset>`;
    }
    return `<label class="x-field"><span>${esc(f.label)}${required ? ' <i aria-hidden="true">*</i>' : ' <small>(اختیاری)</small>'}</span>
      <select name="${key}" ${required ? "required" : ""}><option value="">انتخاب کنید</option>${f.options.map(([v, l]) => `<option value="${v}" ${val === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  }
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
  function softwareField() {
    const f = bank.intake.software, sel = state.intake.softwareList || (state.intake.software ? [state.intake.software] : []);
    return `<fieldset class="x-field x-wide"><legend>${esc(f.label)} <i aria-hidden="true">*</i> <small>(چند گزینه را می‌توانید انتخاب کنید)</small></legend><div class="x-checks">${f.options.map(([v, l]) =>
      `<label class="x-chk"><input type="checkbox" name="softwareList" value="${v}" ${sel.includes(v) ? "checked" : ""}/> <span>${esc(l)}</span></label>`).join("")}</div></fieldset>`;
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
    const req = ["industry", "employees", "productionType", "software", "role"];
    return `<form class="x-card" id="intakeForm" novalidate>
      <div class="x-head"><p class="kicker">مرحله ۱ از ۳ — شناخت سازمان</p><h2 class="h2s">اطلاعات پایه سازمان</h2>
      <p class="muted mt8">سؤال‌ها بر اساس این اطلاعات انتخاب می‌شوند؛ برای نمونه، سازمان خدماتی سؤال ماشین‌آلات دریافت نمی‌کند.</p></div>
      <div class="x-grid">
        <label class="x-field"><span>نام سازمان <small>(اختیاری؛ فقط روی گزارش شما)</small></span><input name="orgName" type="text" maxlength="80" autocomplete="organization" value="${esc(state.intake.orgName || "")}"/></label>
        ${field("industry", true)}${field("businessType")}${field("employees", true)}${field("branches")}${field("units")}${productionTypeField()}${field("role", true)}${softwareField()}${field("targetLevel")}${levelHelp()}
        <label class="x-field x-wide"><span>مهم‌ترین دغدغه سازمان <small>(اختیاری)</small></span><textarea name="concern" rows="2" maxlength="400">${esc(state.intake.concern || "")}</textarea></label>
        ${field("criticalNeeds")}
      </div>
      ${contactFields()}
      <p class="x-send-note">${SEND_NOTE}</p>
      <p class="x-err" id="intakeErr" role="alert" hidden></p>
      <div class="actions"><button class="btn btn-primary" type="submit">ادامه به پرسشنامه</button></div>
    </form>`;
  }
  function contactFields() {
    const L = state.lead || {};
    const f = (name, label, req, attrs, val) => `<div class="x-field${req ? " x-req" : ""}"><label for="f-${name}">${label}${req ? ' <i aria-hidden="true">*</i><span class="visually-hidden"> (الزامی)</span>' : ' <small>(اختیاری)</small>'}</label>
          <input id="f-${name}" name="${name}" ${attrs} ${req ? 'required aria-required="true"' : ""} aria-describedby="e-${name}" value="${esc(val || "")}"/><p class="x-ferr" id="e-${name}" hidden></p></div>`;
    return `<fieldset class="x-contact"><legend>اطلاعات تماس</legend>
      <div class="x-grid">
        ${f("leadName", "نام و نام خانوادگی", true, 'type="text" autocomplete="name" maxlength="80"', L.name)}
        ${f("leadMobile", "شماره تماس (موبایل)", true, 'type="tel" inputmode="tel" dir="ltr" autocomplete="tel" maxlength="20" placeholder="09xx xxx xxxx"', L.mobile)}
        ${f("leadEmail", "ایمیل", false, 'type="email" dir="ltr" autocomplete="email" maxlength="120"', L.email)}
        ${f("leadCity", "استان و شهر", false, 'type="text" autocomplete="address-level2" maxlength="60"', L.city)}
      </div></fieldset>`;
  }
  /* required contact: name + Iranian mobile (Persian/Arabic digits accepted); email optional but must be valid if given */
  function contactErrors(L) {
    const S = window.LX360Site, e = {}, name = String(L.name || "").trim().replace(/\s+/g, " ");
    if (!name) e.leadName = "لطفاً نام و نام خانوادگی را وارد کنید.";
    else if (name.replace(/[\s.\-]/g, "").length < 3 || /\d/.test(S ? S.faToEn(name) : name)) e.leadName = "نام و نام خانوادگی را کامل و بدون عدد بنویسید.";
    if (!String(L.mobile || "").trim()) e.leadMobile = "لطفاً شماره تماس را وارد کنید.";
    else if (S && !S.irMobile(L.mobile)) e.leadMobile = "شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود؛ مثال: ۰۹۱۲۱۲۳۴۵۶۷";
    if (S && L.email && !S.validEmail(L.email)) e.leadEmail = "نشانی ایمیل معتبر نیست؛ آن را اصلاح کنید یا خالی بگذارید.";
    return e;
  }
  function showFieldErrors(form, errs, names) {
    names.forEach(n => { const el = form.elements[n], p = document.getElementById("e-" + n); if (!el || !p) return;
      if (errs[n]) { p.textContent = errs[n]; p.hidden = false; el.setAttribute("aria-invalid", "true"); } else { p.textContent = ""; p.hidden = true; el.removeAttribute("aria-invalid"); } });
  }
  function readContact(form) {
    const v = n => (form.elements[n] ? form.elements[n].value.trim() : "");
    return { name: v("leadName"), mobile: v("leadMobile"), email: v("leadEmail"), city: v("leadCity") };
  }
  function readIntake(form) {
    const fd = new FormData(form), o = {};
    for (const k of Object.keys(bank.intake)) { if (k === "software" || k === "productionType" || k === "monthlyOrders") continue; if (bank.intake[k].multi) o[k] = fd.getAll(k); else { const v = fd.get(k); if (v) o[k] = v; } }
    const pt = fd.getAll("productionTypes"); if (pt.length) { o.productionTypes = pt; o.productionType = ptScoreKey(pt); }
    const sw = fd.getAll("softwareList"); if (sw.length) { o.softwareList = sw; o.software = sw.slice().sort((a, b) => SW_RANK.indexOf(b) - SW_RANK.indexOf(a))[0]; }
    ["orgName", "concern"].forEach(k => { const v = (fd.get(k) || "").trim(); if (v) o[k] = v; });
    return o;
  }
  function bindIntake() {
    const form = document.getElementById("intakeForm");
    const CN = ["leadName", "leadMobile", "leadEmail"];
    let tried = false;
    form.addEventListener("change", () => { state.intake = readIntake(form); state.lead = Object.assign({}, state.lead, readContact(form)); save(); const er = document.getElementById("intakeErr"); if (er) er.hidden = true; });
    // errors appear on submit (no blur validation: a message appearing on blur shifts the layout under a tap on the button),
    // then update live while typing; a fixed field clears its message at once
    form.addEventListener("input", e => { const n = e.target && e.target.name; if (!CN.includes(n)) return; const errs = contactErrors(readContact(form)); if (tried || !errs[n]) showFieldErrors(form, errs, [n]); });
    form.addEventListener("submit", e => {
      e.preventDefault(); tried = true; state.intake = readIntake(form); state.lead = Object.assign({}, state.lead, readContact(form)); save();
      const miss = ["industry", "employees", "productionType", "software", "role"].filter(k => !state.intake[k]);
      const err = document.getElementById("intakeErr"), cErr = contactErrors(state.lead || {});
      showFieldErrors(form, cErr, CN);
      const bad = Object.keys(cErr);
      if (miss.length || bad.length) {
        const parts = [];
        if (miss.length) parts.push("لطفاً این موارد را انتخاب کنید: " + miss.map(k => bank.intake[k].label.replace(/\s*\(.*\)\s*$/, "")).join("، "));
        if (bad.length) parts.push("اطلاعات تماس را کامل و درست وارد کنید.");
        err.hidden = false; err.textContent = parts.join(" ");
        const target = miss.length ? form.querySelector(`[name=${miss[0] === "software" ? "softwareList" : miss[0] === "productionType" ? "productionTypes" : miss[0]}]`) : form.elements[bad[0]];
        (target || form).focus(); return;
      }
      state.lead.name = String(state.lead.name).trim().replace(/\s+/g, " ");
      if (window.LX360Site && window.LX360Site.irMobile(state.lead.mobile)) state.lead.mobile = window.LX360Site.irMobile(state.lead.mobile);
      err.hidden = true; state.current = null;
      if (!state.startPinged && !state.demo && window.LX360Site && window.LX360Site.ping) { window.LX360Site.ping("scan", state.assessmentId); state.startPinged = true; }
      save(); go("quiz");
    });
  }

  /* ---------------- questionnaire ---------------- */
  const list = () => LX.scanQuestions(bank, state.intake, state.answers);
  function renderQuestion() {
    loadSol(); // prefetch the solution KB so the completion summary carries the top issues without waiting
    const qs = list();
    let i = qs.findIndex(q => q.id === state.current);
    if (i < 0) { i = qs.findIndex(q => !state.answers[q.id]); if (i < 0) i = qs.length - 1; }
    const q = qs[i]; state.current = q.id; save();
    const answered = qs.filter(x => state.answers[x.id]).length;
    const remain = qs.length - answered;
    const dom = bank.domains[q.category], a = state.answers[q.id] || {};
    const order = bank.domainOrder.filter(d => qs.some(x => x.category === d));
    const sc = bank.scales[q.scale];
    const opts = q.answerType === "likert5"
      ? sc.labels.map((l, k) => `<button type="button" class="x-opt ${a.v === k + 1 && !a.dk && !a.na ? "on" : ""}" data-v="${k + 1}" aria-pressed="${a.v === k + 1}"><b>${fa(k + 1)}</b><span>${esc(l)}</span></button>`).join("")
      : sc.options.map((o, k) => `<button type="button" class="x-opt ${a.v === k && !a.dk && !a.na ? "on" : ""}" data-v="${k}" aria-pressed="${a.v === k}"><span>${esc(o.label)}</span></button>`).join("");
    view.innerHTML = `<div class="x-card x-quiz">
      <div class="x-head"><p class="kicker">مرحله ۲ از ۳ — ارزیابی</p>
        <div class="x-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${qs.length}" aria-valuenow="${answered}" aria-label="پیشرفت"><i style="width:${(answered / qs.length) * 100}%"></i></div>
        <p class="x-meta"><span>سؤال ${fa(i + 1)} از ${fa(qs.length)}</span><span>حدود ${fa(Math.max(1, Math.ceil((remain * SEC_PER_Q) / 60)))} دقیقه باقی مانده</span></p>
        <ol class="x-stepper" aria-label="حوزه‌ها">${order.map(d => { const dq = qs.filter(x => x.category === d); const done = dq.every(x => state.answers[x.id]);
          return `<li class="${d === q.category ? "cur" : done ? "done" : ""}" title="${esc(bank.domains[d].name)}"><span class="visually-hidden">${esc(bank.domains[d].name)}${done ? " (تکمیل‌شده)" : ""}</span></li>`; }).join("")}</ol>
      </div>
      <p class="x-dom"><span class="mono">${esc(dom.code)} · ${esc(dom.en)}</span>${esc(dom.name)} <small>— ${esc(q.subcategory)}</small>${q.level === "followup" ? ' <em class="x-fu">سؤال تکمیلی</em>' : ""}</p>
      <h2 class="x-q" id="qText">${esc(q.text)}</h2>
      ${q.help ? `<details class="x-help"><summary>توضیح</summary><p>${esc(q.help)}</p></details>` : ""}
      <div class="x-opts ${q.answerType === "choice" ? "x-choice" : ""}" role="group" aria-labelledby="qText">${opts}</div>
      <div class="x-alt"><button type="button" class="x-opt2 ${a.dk ? "on" : ""}" data-dk="1" aria-pressed="${!!a.dk}">نمی‌دانم</button><button type="button" class="x-opt2 ${a.na ? "on" : ""}" data-na="1" aria-pressed="${!!a.na}">نامرتبط با سازمان ما</button>
        <p class="x-hint">«نمی‌دانم» امتیاز را کم نمی‌کند، فقط اطمینان تحلیل را پایین می‌آورد. «نامرتبط» از محاسبه حذف می‌شود.</p></div>
      <div class="x-nav"><button type="button" class="btn btn-ghost btn-sm" id="qBack" ${i === 0 ? "" : ""}>${i === 0 ? "بازگشت به اطلاعات سازمان" : "سؤال قبلی"}</button>
        <span class="x-saved" aria-live="polite">${answered ? "پاسخ‌ها ذخیره شد" : ""}</span>
        <button type="button" class="btn btn-primary btn-sm" id="qNext" ${state.answers[q.id] ? "" : "disabled"}>${i === qs.length - 1 ? "مشاهده نتایج" : "سؤال بعدی"}</button></div>
    </div>`;
    view.firstElementChild.dataset.qid = q.id;
    const pick = ans => {
      state.answers[q.id] = ans; save();
      const nq = list(); const j = nq.findIndex(x => x.id === q.id);
      const nextQ = nq.slice(j + 1).find(() => true);
      setTimeout(() => { if (nextQ) { state.current = nextQ.id; save(); renderQuestion(); focusQ(); } else finish(); }, 180);
    };
    view.querySelectorAll(".x-opt").forEach(b => b.addEventListener("click", () => pick({ v: +b.dataset.v })));
    view.querySelector("[data-dk]").addEventListener("click", () => pick({ dk: true }));
    view.querySelector("[data-na]").addEventListener("click", () => pick({ na: true }));
    document.getElementById("qBack").addEventListener("click", () => { if (i === 0) render("intake"); else { state.current = qs[i - 1].id; save(); renderQuestion(); focusQ(); } });
    document.getElementById("qNext").addEventListener("click", () => { const nq = list(); const j = nq.findIndex(x => x.id === q.id); if (j < nq.length - 1) { state.current = nq[j + 1].id; save(); renderQuestion(); focusQ(); } else finish(); });
  }
  const focusQ = () => { const h = document.getElementById("qText"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } };
  document.addEventListener("keydown", e => {
    if (!document.querySelector(".x-quiz") || e.target.closest("input,textarea,select")) return;
    const k = "۱۲۳۴۵".indexOf(e.key) >= 0 ? "۱۲۳۴۵".indexOf(e.key) + 1 : +e.key;
    if (k >= 1 && k <= 5) { const b = view.querySelectorAll(".x-opt")[k - 1]; if (b) b.click(); }
  });
  function finish() {
    const qs = list();
    const missing = qs.filter(q => !state.answers[q.id]);
    if (missing.length) { state.current = missing[0].id; save(); renderQuestion(); return; }
    state.completedAt = new Date().toISOString(); state.modelVersion = config.version; state.autoSend = true; save();
    queueSummary(); go("results"); scheduleReport();
  }

  /* ---------------- results ---------------- */
  function compute() { return dropAsked(LX.computeAll(bank, registry, state.completedAt && !state.modelVersion ? legacyConfig : state.modelVersion === "0.2.0" ? priorConfig : config, state.intake, state.answers, { contactConsent: hasContact() })); }
  const hasContact = () => !!(state && state.lead && (state.lead.mobile || state.lead.email || state.lead.contact));
  function dropAsked(r) { if (r && r.erp && Array.isArray(r.erp.missing)) r.erp.missing = r.erp.missing.filter(m => m !== "حجم تراکنش‌ها و سفارش‌های ماهانه"); return r; }
  const NA = "داده کافی نیست";
  const STLABEL = { ok: "", insufficient: NA, "not-applicable": "موضوعیت ندارد", "multi-respondent-only": NA };
  const STSUB = { "multi-respondent-only": "نیازمند ارزیابی چندپاسخ‌دهنده" };
  function tile(i, sub) {
    if (!i) return "";
    const v = i.value;
    return `<div class="x-tile"><p class="x-tk mono">${i.key}</p><p class="x-tn">${esc(i.name)}</p><p class="x-tv">${v == null ? `<span class="x-na">${STLABEL[i.status] || NA}</span>` : fa(v) + '<small>/۱۰۰</small>'}</p>${sub || (v == null && STSUB[i.status]) ? `<p class="x-ts">${sub || STSUB[i.status]}</p>` : ""}</div>`;
  }
  function chartBox(id, title, desc, table, tall) {
    return `<figure class="x-chart"><figcaption><b>${title}</b>${desc ? `<span>${desc}</span>` : ""}</figcaption><div class="x-cv ${tall ? "tall" : ""}" id="${id}" dir="ltr" role="img" aria-label="${esc(title)}"></div>
      ${table ? `<details class="x-tbl"><summary>نمایش جدول داده</summary>${table}</details>` : ""}</figure>`;
  }
  /* Scan results = the same scope as the Scan PDF (/360/report/) and the site's «Scan رایگان در برابر Deep» table:
     20 domain scores; root causes only for the main findings; critical answers only (no severity / data status);
     a general roadmap up to 90 days with owner (no Gantt, no first step); 3 issues + 5 immediate actions + 30-day plan (no RACI, no 30–365 roadmap). */
  const faD = x => String(x == null ? "" : x).replace(/[0-9]/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
  // isolate Latin runs with spaces/parentheses («BOM (MRP)», «(TOC)») so they do not flip inside Persian text
  const LATIN = /\(?[A-Za-z][A-Za-z0-9 ()\/&+.\-]*[A-Za-z0-9)]/g;
  const tb = x => { const str = String(x == null ? "" : x); let out = "", last = 0; for (const m of str.matchAll(LATIN)) { const y = m[0].trim(); const ok = (y.match(/\(/g) || []).length === (y.match(/\)/g) || []).length && /[ ()]/.test(y); out += esc(str.slice(last, m.index)) + (ok ? `<bdi dir="ltr">${esc(m[0])}</bdi>` : esc(m[0])); last = m.index + m[0].length; } return out + esc(str.slice(last)); };
  const HZW = [[0, 7], [0, 30], [30, 90], [90, 180], [180, 365]];
  const PRIO = p => ({ P0: 0, P1: 1, P2: 2, P3: 3 }[p] ?? 4);
  function renderResults() {
    const r = compute(), I = r.indices;
    const date = new Date(state.completedAt || Date.now()).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
    const isDemo = !!state.demo;
    const topFind = r.findings.slice(0, 4);
    const road = (r.roadmap || []).map(x => ({ ...x, w: Array.isArray(x.window) && x.window.length === 2 ? x.window : HZW[Math.max(0, Math.min(4, x.horizonIndex || 0))] }))
      .filter(x => x.w[1] <= 90).sort((a, b) => PRIO(a.priority) - PRIO(b.priority) || a.w[0] - b.w[0]).slice(0, 10);
    const kpis = [...new Set(r.findings.flatMap(f => f.kpis || []))].slice(0, 10);
    const nec = v => (v >= 70 ? "ضرورت بالا" : v >= 45 ? "ضرورت متوسط" : "ضرورت پایین");
    view.innerHTML = `
    ${isDemo ? `<p class="x-demo">داده نمایشی — این نتایج از یک سازمان فرضی است و فقط برای آشنایی با خروجی ارائه می‌شود. <button class="btn btn-primary btn-sm" data-go="intake">شروع ارزیابی واقعی</button></p>` : ""}
    <div class="x-card x-rhead">
      <div><p class="kicker">مرحله ۳ از ۳ — نتایج Scan رایگان</p><h2 class="h2s">نتیجه عارضه‌یابی اولیه${state.intake.orgName ? " — " + esc(state.intake.orgName) : ""}</h2>
      <p class="x-label">${esc(r.label)}</p>
      <p class="x-ids"><span>شناسه: <b class="mono">${esc(state.assessmentId)}</b></span><span>تاریخ: ${date}</span><span>نسخه مدل: <span class="mono">${esc(r.modelId)} ${esc(r.modelVersion)}</span></span><span>تعداد سؤال‌ها: ${fa(r.asked)}</span></p></div>
      <div class="actions"><a class="btn btn-primary" href="/360/report/${isDemo ? "?demo=1" : ""}" id="btnReport">مشاهده و دانلود گزارش PDF</a>${isDemo ? "" : `<a class="btn lx-btn-deep" href="/360/deep/">گام بعد: ارزیابی تخصصی Deep <small>· ۲۴۰ سؤال</small></a>`}<button class="btn btn-ghost" id="btnEdit">ویرایش پاسخ‌ها</button><button class="btn btn-ghost" data-go="intake">ارزیابی جدید</button></div>
    </div>
    <h3 class="x-h3">۱. خلاصه مدیریتی</h3>
    <div class="x-tiles">${tile(I.OHI)}${tile(I.OMI, r.maturity.level ? `سطح ${fa(r.maturity.level)}: ${esc(r.maturity.name)}` : "")}${tile(I.DMI)}${tile(I.ERI, I.ERI && I.ERI.blockers && I.ERI.blockers.length ? "دارای مانع حیاتی" : "")}${tile(I.ENI, I.ENI && I.ENI.value != null ? nec(I.ENI.value) : "")}${tile(I.ARI)}${tile(I.LFI, esc(r.fit.title))}${tile(I.EGI)}</div>
    <p class="x-note">شاخص‌ها مستقل از هم محاسبه می‌شوند؛ ضرورت ERP با آمادگی استقرار یکسان نیست. این نتیجه دیدگاه یک پاسخ‌دهنده و در حد برآورد اولیه است.</p>
    <div class="x-card x-sum"><h3>جمع‌بندی صریح</h3><ul>${r.statements.slice(0, 5).map(s => `<li>${esc(s)}</li>`).join("") || "<li>نتیجه‌گیری صریحی از این پاسخ‌ها به دست نیامد.</li>"}</ul>
      ${r.criticalIssues.length ? `<div class="x-crit"><b>پاسخ‌های بحرانی:</b><ul>${r.criticalIssues.slice(0, 6).map(c => `<li>${esc(c.domainName)}: ${esc(c.text)} — <i>${esc(c.answer)}</i></li>`).join("")}</ul></div>` : ""}</div>
    <h3 class="x-h3">۲. سه عارضه اصلی، اقدام فوری و برنامه ۳۰ روزه</h3>
    <div class="x-card sx-card" id="sxScan" aria-busy="true"><p class="muted">در حال آماده‌سازی راهکارهای عملی…</p></div>
    <h3 class="x-h3">۳. ERP و تناسب LignoX</h3>
    <div class="x-two">
      <div class="x-card"><p class="kicker">تشخیص ضرورت ERP — مستقل از برند</p><h3>${esc(r.erp.title)}</h3>
        <p>ضرورت <bdi dir="ltr">ERP (ENI)</bdi>: <b>${I.ENI && I.ENI.value != null ? fa(I.ENI.value) : NA}</b> · آمادگی استقرار <bdi dir="ltr">(ERI)</bdi>: <b>${I.ERI && I.ERI.value != null ? fa(I.ERI.value) : NA}</b></p>
        <ul class="x-ul">${r.erp.why.slice(0, 3).map(w => `<li>${esc(w)}</li>`).join("")}</ul>
        ${r.erp.next ? `<p><b>اقدام بعدی:</b> ${esc(r.erp.next)}</p>` : ""}</div>
      <div class="x-card"><p class="kicker">تناسب واقعی LignoX</p><h3>${esc(r.fit.title)}</h3>
        <ul class="x-ul">${r.fit.notes.slice(0, 3).map(w => `<li>${esc(w)}</li>`).join("")}</ul>
        <p class="x-hint">قابلیت‌های برنامه‌ریزی‌شده یا در حال توسعه در پوشش نیاز حساب نمی‌شوند. بررسی سایر تأمین‌کنندگان نیز توصیه می‌شود.</p></div>
    </div>
    <h3 class="x-h3">۴. امتیاز ۲۰ حوزه و چهار بُعد بلوغ</h3>
    <div class="x-charts">
      ${r.radarGroups ? r.radarGroups.filter(group => CH.opts.radar(r, true, group)).map(group => chartBox("c-radar-" + group.id, group.name, "", null, true)).join("") : chartBox("c-radar", "نمودار راداری حوزه‌ها", "وضعیت فعلی در برابر سطح هدفی که انتخاب کردید", CH.tables.domains(r), true)}
      ${chartBox("c-heat", "امتیاز حوزه‌ها در چهار بُعد", "تعریف، اندازه‌گیری، اجرا، بهبود؛ «—» یعنی پاسخ معتبر کافی نیست", CH.tables.heatmap(r), true)}
      ${chartBox("c-gap", "فاصله تا هدف", `فاصله هر حوزه تا امتیاز هدف ${fa(r.target.score)}`, null, true)}
      ${chartBox("c-mat", "سطح بلوغ سازمانی", r.maturity.level ? `سطح فعلی: ${fa(r.maturity.level)} — ${esc(r.maturity.name)}` : NA)}
    </div>
    ${r.strengths.length ? `<div class="x-card"><h3>نقاط قوت</h3><p class="kpis">${r.strengths.map(s => `<span>${esc(s.name)} · ${fa(s.score)}</span>`).join("")}</p></div>` : ""}
    <h3 class="x-h3">۵. یافته‌های اصلی، ریشه‌ها و اقدام</h3>
    <p class="x-hint">ریشه‌یابی در Scan فقط برای یافته‌های اصلی انجام می‌شود؛ ریشه‌ها فرضیه‌اند و پیش از اقدام باید با داده تأیید شوند.</p>
    ${topFind.length ? topFind.map((f, k) => `<details class="x-find" ${k === 0 ? "open" : ""}><summary><span class="x-sev" style="--s:${f.severity}">${fa(f.severity)}</span><b>${esc(f.title)}</b>${f.critical ? '<em>بحرانی</em>' : ""}<small>${esc(f.domainName)}</small></summary>
      <div class="x-fb"><p>${esc(f.description)}</p>
      <div class="x-cols"><div><h4>شواهد از پاسخ‌ها</h4><ul>${(f.evidence || []).slice(0, 3).map(e => `<li>${esc(e.text)} — <i>${esc(e.answer)}</i></li>`).join("") || `<li>${NA}</li>`}</ul></div>
      <div><h4>ریشه‌های احتمالی (فرضیه)</h4><ul>${(f.hypotheses || []).slice(0, 3).map(h => `<li>${tb(h)}</li>`).join("") || `<li>${NA}</li>`}</ul></div>
      <div><h4>اقدام پیشنهادی</h4><ul>${(f.solutions || []).slice(0, 3).map(s => `<li>${tb(s.text)}</li>`).join("") || `<li>${NA}</li>`}</ul></div></div></div></details>`).join("")
      : `<div class="x-card"><p>عارضه‌ای با شدت قابل توجه در پاسخ‌ها دیده نشد. این به معنای نبود مسئله نیست؛ ارزیابی تخصصی می‌تواند تصویر دقیق‌تری بدهد.</p></div>`}
    <div class="x-card"><p class="kicker">۶. نقشه راه کلی ۹۰ روزه</p><h3>اقدامات اولویت‌دار با مسئول پیشنهادی</h3>
      ${road.length ? `<div class="table-wrap"><table class="rt"><thead><tr><th>اولویت</th><th>اقدام</th><th>بازه</th><th>مسئول پیشنهادی</th><th>شاخص</th></tr></thead><tbody>
      ${road.map(x => `<tr><td class="mono">${esc(x.priority || "—")}</td><td>${tb(x.title)}</td><td>${faD(esc(x.horizon || `روز ${x.w[0]} تا ${x.w[1]}`))}</td><td>${esc(x.owner || "—")}</td><td>${esc(x.kpi || "—")}</td></tr>`).join("")}</tbody></table></div>` : `<p>اقدامی برای نقشه راه استخراج نشد.</p>`}
      ${kpis.length ? `<h4>شاخص‌های پیشنهادی</h4><p class="kpis">${kpis.map(k => `<span>${esc(k)}</span>`).join("")}</p>` : ""}
      <p class="x-hint">نقشه راه کلی Scan؛ گانت ۱۳ هفته‌ای، قدم اول هر اقدام، RACI و نقشه راه ۳۰ تا ۳۶۵ روزه در ارزیابی تخصصی Deep ارائه می‌شود.</p></div>
    ${sendCard()}
    <p class="disclaimer">${esc(r.label)}. تمام نمودارها فقط از پاسخ‌های همین ارزیابی ساخته شده‌اند. ریشه‌ها فرضیه‌اند، نه علت قطعی.</p>`;
    document.getElementById("btnEdit").addEventListener("click", () => { state.completedAt = null; state.current = null; save(); go("quiz"); });
    loadSol().then(() => { const el = document.getElementById("sxScan"); if (!el) return; const out = scanSolution(r);
      el.removeAttribute("aria-busy");
      el.innerHTML = out ? window.LX360Solutions.renderScan(out, { deepNote: isDemo ? "" : "برای ریشه‌یابی کامل، وابستگی میان حوزه‌ها، نقشه راه ۳۶۵ روزه و RACI، ارزیابی تخصصی Deep را انجام دهید." }) : `<p class="muted">بارگذاری راهکارها ممکن نشد؛ صفحه را دوباره باز کنید.</p>`; });
    drawCharts(r);
  }

  function loadEcharts() {
    if (window.echarts) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/assets/vendor/echarts/echarts.min.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function drawCharts(r) {
    const compact = innerWidth < 640;
    const map = { ...Object.fromEntries((r.radarGroups || []).map(group => ["c-radar-" + group.id, CH.opts.radar(r, compact, group)])), "c-radar": CH.opts.radar(r, compact), "c-heat": CH.opts.heatmap(r, compact), "c-gap": CH.opts.gap(r, compact), "c-mat": CH.opts.maturity(r) };
    Promise.all([loadEcharts(), document.fonts ? document.fonts.ready : Promise.resolve()]).then(() => {
      Object.entries(map).forEach(([id, o]) => {
        const el = document.getElementById(id); if (!el) return;
        if (!o) { el.innerHTML = `<p class="x-empty">اطلاعات ناکافی برای این نمودار</p>`; el.classList.add("empty"); return; }
        const c = echarts.init(el, null, { renderer: "svg" }); c.setOption(o); charts.push(c);
      });
      if ("ResizeObserver" in window) { const ro = new ResizeObserver(() => charts.forEach(c => c.resize())); document.querySelectorAll(".x-cv").forEach(el => ro.observe(el)); }
    }).catch(() => { document.querySelectorAll(".x-cv").forEach(el => (el.innerHTML = `<p class="x-empty">نمودار بارگذاری نشد؛ جدول داده را باز کنید.</p>`)); });
  }

  /* ---------------- finished report as PDF for the LignoX team: always sent on completion, with all intake + contact fields ---------------- */
  function scanSummary() {
    let r = null; try { r = compute(); } catch (e) { r = null; }
    const I = (r && r.indices) || {}, idx = {}; Object.keys(I).forEach(k => { idx[k] = I[k] && Number.isFinite(I[k].value) ? Math.round(I[k].value) : null; });
    const doms = {}, names = {}; Object.values((r && r.domains) || {}).forEach(d => { doms[d.id] = d.status === "ok" && Number.isFinite(d.score) ? Math.round(d.score) : null; names[d.id] = d.name; });
    let top = []; try { const o = scanSolution(r); if (o && o.issues) top = o.issues.map(x => x.name + ": " + x.title); } catch (e) { top = []; }
    return { overall: idx.OHI != null ? idx.OHI : null, indices: idx, maturityLevel: r && r.maturity ? r.maturity.level || null : null, domains: doms, domainNames: names, findings: r ? r.findings.slice(0, 5).map(f => f.title) : [], topIssues: top };
  }
  const leadFields = L => { const lead = {}; ["name", "mobile", "email", "city"].forEach(k => { if (L && L[k]) lead[k] = L[k]; }); if (state.intake.orgName) lead.org = state.intake.orgName; return lead; };
  function reportMeta(kind) {
    const L = state.lead || {};
    return { type: "scan", kind, assessmentId: state.assessmentId, intake: state.intake, lead: leadFields(L),
      intakeRows: window.LX360Site.intakeRows(bank, state.intake, leadFields(L)), answers: state.answers, summary: scanSummary(),
      modelVersion: state.modelVersion || (config && config.version) || null, completedAt: state.completedAt, notice: SEND_NOTE, source: location.origin + "/360/" };
  }
  /* small JSON (intake + contact + summary) into the persistent outbox right away; the PDF follows as a reply in Telegram */
  let sumQueued = null;
  function queueSummary() {
    const S = window.LX360Site;
    if (!S || !S.enqueue || !state || state.demo || !state.completedAt || !state.autoSend || new URLSearchParams(location.search).has("lxpdf")) return;
    const tag = state.assessmentId + ":" + state.completedAt; if (sumQueued === tag) return; sumQueued = tag;
    const id = state.assessmentId, at = state.completedAt;
    const go_ = () => { if (state && state.assessmentId === id && state.completedAt === at) { try { S.enqueue(reportMeta("summary")); } catch (e) { /* never block the results */ } } };
    if (solKB) go_(); else Promise.race([loadSol(), new Promise(r => setTimeout(r, 1200))]).then(go_, go_);
  }
  let pdfBusy = false;
  function scheduleReport() {
    const S = window.LX360Site;
    if (pdfBusy || !S || !S.submitReport || !state || state.demo || !state.completedAt || !state.autoSend || new URLSearchParams(location.search).has("lxpdf")) return;
    if (S.reportSent("scan", state.assessmentId, state.completedAt)) return;
    pdfBusy = true;
    const id = state.assessmentId, at = state.completedAt;
    const run = () => (window.LX360Pdf ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/assets/v2/360/report-pdf.js?v=3"; s.onload = res; s.onerror = rej; document.head.appendChild(s); }))
      .then(() => window.LX360Pdf.fromPage("/360/report/", { margins: [13, 12, 13, 12], title: "LignoX 360 Scan — " + (state.intake.orgName || id) }))
      .then(pdf => loadSol().then(() => pdf))
      .then(pdf => (!state || state.assessmentId !== id || state.completedAt !== at ? "stale" : S.submitReport(reportMeta("report"), pdf)))
      .catch(() => "failed")
      .then(() => { pdfBusy = false; }); // the summary is already queued; a failed PDF is retried on the next visit
    setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 5000 }) : run()), 2500);
  }

  /* ---------------- report delivery card (replaces the old consent form) ---------------- */
  function sendCard() {
    const L = state.lead || {}, rows = [["نام", L.name], ["موبایل", L.mobile], ["ایمیل", L.email], ["شهر", L.city]].filter(x => x[1]);
    return `<div class="x-card x-lead">
      <p class="kicker">گزارش کامل</p><h3>گزارش اختصاصی سازمان شما آماده است.</h3>
      ${state.demo ? `<p class="muted">داده نمایشی — این نتیجه از یک سازمان فرضی است.</p>` : ""}
      <p class="x-hint">برای دانلود PDF به اطلاعات تماس نیازی نیست. <a href="/privacy/#lignox-360">حریم خصوصی LignoX 360</a> · تماس: <a href="tel:${window.LIGNOX_CONTACT_TEL}"><span class="ltr">${window.LIGNOX_CONTACT_TEL_FA}</span></a></p>
      <div class="actions"><a class="btn btn-primary" href="/360/report/${state.demo ? "?demo=1" : ""}">دانلود PDF</a></div>
    </div>`;
  }

  /* ---------------- demo (clearly labelled) ---------------- */
  function demoState() {
    const s = fresh(); s.demo = true; s.modelVersion = config.version; s.assessmentId = "DEMO-0000"; s.completedAt = new Date().toISOString();
    s.intake = { orgName: "سازمان نمایشی", industry: "furniture", businessType: "b2b", employees: "50-199", branches: "1", units: "4-7", productionType: "mto", productionTypes: ["mto", "eto", "install"], monthlyOrders: "300-2000", role: "ceo", software: "excel", targetLevel: "3", criticalNeeds: ["production_planning"] };
    const spec = { production: 2, inventory: 2, procurement: 2, bpm: 2, sales: 3, data: 2, leadership: 3, strategy: 3, quality: 3, it: 3 };
    for (let g = 0; g < 200; g++) { const q = LX.scanQuestions(bank, s.intake, s.answers).find(x => !s.answers[x.id]); if (!q) break; const h = spec[q.category] || 4; const raw = q.reverseScoring ? 6 - h : h; s.answers[q.id] = { v: q.answerType === "choice" ? raw - 1 : raw }; }
    return s;
  }
})();
