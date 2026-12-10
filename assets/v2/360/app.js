/* LignoX 360 — questionnaire UI (client-side only). State is kept in localStorage on this device. */
(() => {
  "use strict";
  const LX = window.LX360, CH = window.LX360Charts, fa = CH.fa, esc = CH.esc;
  const KEY = "lx360.state.v1";
  const DATA = "/assets/v2/360/data/";
  const view = document.getElementById("view");
  const SEC_PER_Q = 15;
  let bank, registry, config, priorConfig, legacyConfig, state, charts = [];

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const save = () => { try { if (state && state.demo) sessionStorage.setItem("lx360.demo", JSON.stringify(state)); else localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ } };
  const fresh = () => ({ v: 1, assessmentId: LX.newAssessmentId(), createdAt: new Date().toISOString(), intake: {}, answers: {}, current: null, completedAt: null, lead: {} });

  if (window.LX360Site) window.LX360Site.price(document);
  let startNow = null, pendingStart = false;
  const SEND_NOTE = "با تکمیل ارزیابی، نتیجه برای تیم LignoX ارسال می‌شود.";
  const unfinished = () => !!(state && !state.completedAt && !state.demo && Object.keys(state.answers || {}).length);
  document.getElementById("btnStart").addEventListener("click", e => { e.preventDefault(); e.stopPropagation();
    if (startNow) { if (unfinished()) { view.innerHTML = startCard(); toApp(); } else startNow(); } else { pendingStart = true; view.innerHTML = '<div class="x-card"><p>در حال آماده‌سازی پرسشنامه…</p></div>'; toApp(); } });
  Promise.all(["question-bank.v1.json", "capability-registry.v1.json", "model-config.v3.json", "model-config.v2.json", "model-config.v1.json"].map(f => fetch(DATA + f + "?v=20261210").then(r => { if (!r.ok) throw new Error(f); return r.json(); })))
    .then(([b, r, c, prior, legacy]) => { bank = b; registry = r; config = c; priorConfig = prior; legacyConfig = legacy; init(); })
    .catch(() => { view.innerHTML = `<div class="x-card"><p>بارگذاری مدل ارزیابی ممکن نشد. اتصال اینترنت را بررسی کنید و صفحه را دوباره باز کنید.</p></div>`; });

  function init() {
    state = load();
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
    if (state && state.completedAt) scheduleReport();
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
        ${field("industry", true)}${field("businessType")}${field("employees", true)}${field("branches")}${field("units")}${field("productionType", true)}${field("role", true)}${softwareField()}${field("targetLevel")}${levelHelp()}
        <label class="x-field x-wide"><span>مهم‌ترین دغدغه سازمان <small>(اختیاری)</small></span><textarea name="concern" rows="2" maxlength="400">${esc(state.intake.concern || "")}</textarea></label>
        ${field("criticalNeeds")}
      </div>
      <p class="x-err" id="intakeErr" role="alert" hidden></p>
      <div class="actions"><button class="btn btn-primary" type="submit">ادامه به پرسشنامه</button></div>
    </form>`;
  }
  function readIntake(form) {
    const fd = new FormData(form), o = {};
    for (const k of Object.keys(bank.intake)) { if (k === "software" || k === "monthlyOrders") continue; if (bank.intake[k].multi) o[k] = fd.getAll(k); else { const v = fd.get(k); if (v) o[k] = v; } }
    const sw = fd.getAll("softwareList"); if (sw.length) { o.softwareList = sw; o.software = sw.slice().sort((a, b) => SW_RANK.indexOf(b) - SW_RANK.indexOf(a))[0]; }
    ["orgName", "concern"].forEach(k => { const v = (fd.get(k) || "").trim(); if (v) o[k] = v; });
    return o;
  }
  function bindIntake() {
    const form = document.getElementById("intakeForm");
    form.addEventListener("change", () => { state.intake = readIntake(form); save(); const er = document.getElementById("intakeErr"); if (er) er.hidden = true; });
    form.addEventListener("submit", e => {
      e.preventDefault(); state.intake = readIntake(form); save();
      const miss = ["industry", "employees", "productionType", "software", "role"].filter(k => !state.intake[k]);
      const err = document.getElementById("intakeErr");
      if (miss.length) { err.hidden = false; err.textContent = "لطفاً این موارد را انتخاب کنید: " + miss.map(k => bank.intake[k].label).join("، "); (form.querySelector(`[name=${miss[0] === "software" ? "softwareList" : miss[0]}]`) || form).focus(); return; }
      err.hidden = true; state.current = null; save(); go("quiz");
    });
  }

  /* ---------------- questionnaire ---------------- */
  const list = () => LX.scanQuestions(bank, state.intake, state.answers);
  function renderQuestion() {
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
    state.completedAt = new Date().toISOString(); state.modelVersion = config.version; state.autoSend = true; save(); go("results"); scheduleReport();
  }

  /* ---------------- results ---------------- */
  function compute() { return dropAsked(LX.computeAll(bank, registry, state.completedAt && !state.modelVersion ? legacyConfig : state.modelVersion === "0.2.0" ? priorConfig : config, state.intake, state.answers, { contactConsent: !!(state.lead && state.lead.contact) })); }
  function dropAsked(r) { if (r && r.erp && Array.isArray(r.erp.missing)) r.erp.missing = r.erp.missing.filter(m => m !== "حجم تراکنش‌ها و سفارش‌های ماهانه"); return r; }
  const STLABEL = { ok: "", insufficient: "اطلاعات ناکافی", "not-applicable": "موضوعیت ندارد", "multi-respondent-only": "فقط در ارزیابی چندپاسخ‌دهنده" };
  function tile(i, sub) {
    const v = i.value;
    return `<div class="x-tile"><p class="x-tk mono">${i.key}</p><p class="x-tn">${esc(i.name)}</p><p class="x-tv">${v == null ? `<span class="x-na">${STLABEL[i.status] || "—"}</span>` : fa(v) + '<small>/۱۰۰</small>'}</p>${sub ? `<p class="x-ts">${sub}</p>` : ""}</div>`;
  }
  function chartBox(id, title, desc, table, tall) {
    return `<figure class="x-chart"><figcaption><b>${title}</b>${desc ? `<span>${desc}</span>` : ""}</figcaption><div class="x-cv ${tall ? "tall" : ""}" id="${id}" dir="ltr" role="img" aria-label="${esc(title)}"></div>
      ${table ? `<details class="x-tbl"><summary>نمایش جدول داده</summary>${table}</details>` : ""}</figure>`;
  }
  function renderResults() {
    const r = compute(), I = r.indices, ST = registry.statusLabels;
    const typeLabels = bank.solutionTypes;
    const date = new Date(state.completedAt || Date.now()).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
    const isDemo = !!state.demo;
    const hz = ["فوری", "۳۰ روزه", "۹۰ روزه", "۱۸۰ روزه", "۳۶۵ روزه"];
    view.innerHTML = `
    ${isDemo ? `<p class="x-demo">داده نمایشی — این نتایج از یک سازمان فرضی است و فقط برای آشنایی با خروجی ارائه می‌شود. <button class="btn btn-primary btn-sm" data-go="intake">شروع ارزیابی واقعی</button></p>` : ""}
    <div class="x-card x-rhead">
      <div><p class="kicker">مرحله ۳ از ۳ — نتایج</p><h2 class="h2s">نتیجه عارضه‌یابی اولیه${state.intake.orgName ? " — " + esc(state.intake.orgName) : ""}</h2>
      <p class="x-label">${esc(r.label)}</p>
      ${isDemo ? "" : `<p class="x-send-note">${SEND_NOTE}</p>`}
      <p class="x-ids"><span>شناسه: <b class="mono">${esc(state.assessmentId)}</b></span><span>تاریخ: ${date}</span><span>نسخه مدل: <span class="mono">${esc(r.modelId)} ${esc(r.modelVersion)}</span></span><span>تعداد سؤال‌ها: ${fa(r.asked)}</span></p></div>
      <div class="actions"><a class="btn btn-primary" href="/360/report/${isDemo ? "?demo=1" : ""}" id="btnReport">مشاهده و دانلود گزارش PDF</a>${isDemo ? "" : `<a class="btn lx-btn-deep" href="/360/deep/">گام بعد: ارزیابی تخصصی Deep <small>· ۲۴۰ سؤال</small></a>`}<button class="btn btn-ghost" id="btnEdit">ویرایش پاسخ‌ها</button><button class="btn btn-ghost" data-go="intake">ارزیابی جدید</button></div>
    </div>
    <div class="x-tiles">${tile(I.OHI)}${tile(I.OMI, r.maturity.level ? `سطح ${fa(r.maturity.level)}: ${esc(r.maturity.name)}` : "")}${tile(I.DMI)}${tile(I.ENI, "ضرورت، جدا از آمادگی")}${tile(I.ERI, I.ERI.blockers && I.ERI.blockers.length ? "دارای مانع حیاتی" : "")}${tile(I.ARI)}${tile(I.LFI, esc(r.fit.title))}${tile({ key: "DCI", name: "شاخص اطمینان تشخیص", value: r.confidence.value, status: "ok" }, "اطمینان: " + r.confidence.level)}</div>
    ${CH.reliability(r)}
    <p class="x-note">شاخص‌ها مستقل از هم محاسبه می‌شوند؛ امتیاز سلامت سازمان به تناسب LignoX وابسته نیست و ضرورت ERP با آمادگی استقرار یکسان نیست. EGI (شکاف ادراک) فقط در ارزیابی چندپاسخ‌دهنده محاسبه می‌شود. دقت این اعداد در حد یک برآورد اولیه است.</p>
    <div class="x-card x-sum"><h3>جمع‌بندی صریح</h3><ul>${r.statements.map(s => `<li>${esc(s)}</li>`).join("") || "<li>نتیجه‌گیری صریحی از این پاسخ‌ها به دست نیامد.</li>"}</ul>
      ${r.criticalIssues.length ? `<div class="x-crit"><b>عارضه‌های بحرانی (فارغ از میانگین‌ها):</b><ul>${r.criticalIssues.map(c => `<li>${esc(c.domainName)}: ${esc(c.text)} — <i>${esc(c.answer)}</i></li>`).join("")}</ul></div>` : ""}</div>
    <h3 class="x-h3">داشبورد تحلیلی</h3>
    <div class="x-charts">
      ${r.radarGroups ? r.radarGroups.filter(group => CH.opts.radar(r, true, group)).map(group => chartBox("c-radar-" + group.id, group.name, "", null, true)).join("") : chartBox("c-radar", "نمودار راداری حوزه‌ها", "وضعیت فعلی در برابر سطح هدفی که انتخاب کردید", CH.tables.domains(r), true)}
      ${chartBox("c-heat", "نقشه حرارتی سلامت سازمان", "حوزه‌ها × ابعاد (تعریف، اندازه‌گیری، اجرا، بهبود)؛ «—» یعنی سؤالی در این بعد پرسیده نشده", CH.tables.heatmap(r), true)}
      ${chartBox("c-gap", "تحلیل شکاف", `فاصله هر حوزه تا هدف ${fa(r.target.score)}`, null, true)}
      ${chartBox("c-mat", "سطح بلوغ سازمانی", r.maturity.level ? `سطح فعلی: ${fa(r.maturity.level)} — ${esc(r.maturity.name)}` : "اطلاعات ناکافی")}
      ${CH.opts.erpMatrix(r) ? chartBox("c-erp", "ضرورت در برابر آمادگی ERP", "دو شاخص مستقل؛ ضرورت بالا به معنای آمادگی نیست") : ""}
      ${chartBox("c-conf", "اطمینان به تحلیل", esc(r.confidence.reasons.join(" · ")))}
      ${r.findings.length >= 2 ? chartBox("c-pareto", "پارتو عارضه‌ها", "اولویت بر اساس شدت؛ فراوانی واقعی در ارزیابی تخصصی سنجیده می‌شود", CH.tables.findings(r)) : ""}
      ${r.findings.length ? chartBox("c-iu", "ماتریس اثر و فوریت", "برآورد مدل بر پایه شدت و بحرانی‌بودن پاسخ‌ها") : ""}
      ${Object.keys(r.solutionsDistribution).length ? chartBox("c-sol", "توزیع اقدامات پیشنهادی", "سهم انواع اقدام در پیشنهادها؛ نه درصد تضمینی حل مشکل") : ""}
      ${r.alternatives.length ? chartBox("c-alt", "گزینه‌های فناورانه", "تناسب هر گزینه با وضعیت فعلی، مستقل از برند", CH.tables.alternatives(r)) : ""}
      ${r.fit.needs.length && r.fit.code !== "INSUFFICIENT" ? chartBox("c-fit", "پوشش نیازها توسط قابلیت‌های LignoX", "★ نیاز حیاتی اعلام‌شده توسط شما · فقط قابلیت‌های عملیاتی و نسخه اولیه پوشش حساب می‌شوند", CH.tables.fit(r), true) : ""}
    </div>
    ${r.confidence.contradictions.length ? `<div class="x-card"><h3>ناسازگاری‌های احتمالی در پاسخ‌ها</h3><ul class="x-ul">${r.confidence.contradictions.map(c => `<li>${esc(c.text)}</li>`).join("")}</ul><p class="muted mt8">این موارد اطمینان تحلیل را کاهش داده‌اند و در ارزیابی تخصصی باید بررسی شوند.</p></div>` : ""}
    <h3 class="x-h3">مهم‌ترین عارضه‌ها</h3>
    ${r.findings.length ? r.findings.slice(0, 6).map((f, k) => `<details class="x-find" ${k === 0 ? "open" : ""}><summary><span class="x-sev" style="--s:${f.severity}">${fa(f.severity)}</span><b>${esc(f.title)}</b>${f.critical ? '<em>بحرانی</em>' : ""}<small>اطمینان: ${esc(f.confidenceLabel)}</small></summary>
      <div class="x-fb"><p>${esc(f.description)}</p>
      <div class="x-cols"><div><h4>شواهد (پاسخ‌های شما)</h4><ul>${f.evidence.map(e => `<li>${esc(e.text)} — <i>${esc(e.answer)}</i></li>`).join("")}</ul>
      ${f.missingInfo.length ? `<h4>اطلاعات ناقص</h4><ul>${f.missingInfo.map(m => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}</div>
      <div><h4>ریشه‌های احتمالی (فرضیه)</h4><ul>${f.hypotheses.map(h => `<li>${esc(h)}</li>`).join("")}</ul><p class="x-hint">${esc(f.hypothesisNote)}</p></div>
      <div><h4>راهکارهای اصلاحی</h4><ul>${f.solutions.map(s => `<li><span class="x-ty">${esc(typeLabels[s.type])}</span> ${esc(s.text)}</li>`).join("")}</ul>
      <h4>KPI مرتبط</h4><p class="kpis">${f.kpis.map(k => `<span>${esc(k)}</span>`).join("")}</p>
      <h4>برای اعتبارسنجی</h4><ul>${f.validation.map(v => `<li>${esc(v)}</li>`).join("")}</ul></div></div></div></details>`).join("")
      : `<div class="x-card"><p>عارضه‌ای با شدت قابل توجه در پاسخ‌ها دیده نشد. این به معنای نبود مسئله نیست؛ ارزیابی تخصصی می‌تواند تصویر دقیق‌تری بدهد.</p></div>`}
    ${r.strengths.length ? `<div class="x-card"><h3>نقاط قوت</h3><p class="kpis">${r.strengths.map(s => `<span>${esc(s.name)} · ${fa(s.score)}</span>`).join("")}</p></div>` : ""}
    <div class="x-two">
      <div class="x-card"><p class="kicker">تشخیص ضرورت ERP — مستقل از برند</p><h3>${esc(r.erp.title)}</h3>
        <h4>چرا؟</h4><ul class="x-ul">${r.erp.why.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
        ${r.erp.evidence.length ? `<details class="x-tbl"><summary>شواهد</summary><ul class="x-ul">${r.erp.evidence.map(w => `<li>${esc(w)}</li>`).join("")}</ul></details>` : ""}
        <h4>گزینه‌های دیگر</h4><ul class="x-ul">${r.erp.alternatives.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
        <h4>برای تصمیم قطعی کم است</h4><ul class="x-ul">${r.erp.missing.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
        <h4>اقدام بعدی</h4><p>${esc(r.erp.next)}</p></div>
      <div class="x-card"><p class="kicker">تناسب واقعی LignoX</p><h3>${esc(r.fit.title)}${r.fit.coverage != null ? ` <small class="mono">LFI ${fa(r.fit.coverage)}</small>` : ""}</h3>
        <ul class="x-ul">${r.fit.notes.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
        ${r.fit.needs.length ? `<h4>محدودیت‌ها و پیش‌نیازهای مرتبط</h4><ul class="x-ul">${r.fit.needs.flatMap(n => n.capabilities.filter(c => c.limitations && c.limitations !== "—").map(c => `<li><span class="badge st-${({ Available: "available", Beta: "beta", Partial: "partial", "In Development": "dev", Planned: "planned", Unsupported: "unsupported", Unverified: "unverified" })[c.status]}">${esc(ST[c.status])}</span> ${esc(c.name)}: ${esc(c.limitations)}</li>`)).slice(0, 6).join("")}</ul>` : ""}
        <p class="x-hint">وضعیت قابلیت‌ها از فهرست قابلیت‌های LignoX (نسخه ${esc(registry.version)}) خوانده می‌شود. قابلیت‌های برنامه‌ریزی‌شده، در حال توسعه یا تأییدنشده پوشش حساب نمی‌شوند.</p></div>
    </div>
    ${r.consulting.length ? `<div class="x-card"><p class="kicker">خدمات مشاوره‌ای مرتبط</p><h3>حوزه‌هایی که احتمالاً به کمک تخصصی نیاز دارند</h3><div class="x-cons">${r.consulting.map(c => `<div><b>${esc(c.name)}</b><p>${esc(c.domains.join("، "))}</p><p class="kpis">${c.items.map(i => `<span>${esc(i)}</span>`).join("")}</p></div>`).join("")}</div>
      ${r.referrals.length ? `<h4>ارجاع به متخصص</h4><ul class="x-ul">${r.referrals.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <div class="actions"><a class="btn btn-ghost" href="/consulting/">آشنایی با خدمات مشاوره</a></div></div>` : ""}
    <div class="x-card"><p class="kicker">نقشه راه اولیه</p><h3>اقدامات پیشنهادی بر اساس افق زمانی</h3>
      <div class="table-wrap"><table class="rt"><thead><tr><th>افق</th><th>اقدام</th><th>نوع</th><th>اولویت</th><th>مسئول پیشنهادی</th><th>KPI</th></tr></thead><tbody>
      ${r.roadmap.slice(0, 18).map(x => `<tr><td>${esc(x.horizon)}</td><td>${esc(x.title)}</td><td>${esc(x.stageLabel || typeLabels[x.type] || x.type)}</td><td class="mono">${x.priority}</td><td>${esc(x.owner)}</td><td>${esc(x.kpi)}</td></tr>`).join("")}</tbody></table></div>
      <p class="x-hint">نقشه راه فقط شامل خرید نرم‌افزار نیست؛ اقدامات مدیریتی و فرایندی معمولاً مقدم‌اند. هزینه و زمان دقیق نیازمند اطلاعات بیشتر است.</p></div>
    ${leadForm(r)}
    <p class="disclaimer">${esc(r.label)}. تمام نمودارها فقط از پاسخ‌های همین ارزیابی ساخته شده‌اند. ریشه‌ها فرضیه‌اند، نه علت قطعی.</p>`;
    document.getElementById("btnEdit").addEventListener("click", () => { state.completedAt = null; state.current = null; save(); go("quiz"); });
    bindLead(r);
    drawCharts(r, typeLabels);
  }

  function loadEcharts() {
    if (window.echarts) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/assets/vendor/echarts/echarts.min.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function drawCharts(r, typeLabels) {
    const compact = innerWidth < 640;
    const map = { ...Object.fromEntries((r.radarGroups || []).map(group => ["c-radar-" + group.id, CH.opts.radar(r, compact, group)])), "c-radar": CH.opts.radar(r, compact), "c-heat": CH.opts.heatmap(r, compact), "c-gap": CH.opts.gap(r, compact), "c-mat": CH.opts.maturity(r), "c-erp": CH.opts.erpMatrix(r),
      "c-conf": CH.opts.confidence(r), "c-pareto": CH.opts.pareto(r), "c-iu": CH.opts.impactUrgency(r), "c-sol": CH.opts.solutions(r, typeLabels), "c-alt": CH.opts.alternatives(r), "c-fit": CH.opts.fit(r, compact) };
    Promise.all([loadEcharts(), document.fonts ? document.fonts.ready : Promise.resolve()]).then(() => {
      Object.entries(map).forEach(([id, o]) => {
        const el = document.getElementById(id); if (!el) return;
        if (!o) { el.innerHTML = `<p class="x-empty">اطلاعات ناکافی برای این نمودار</p>`; el.classList.add("empty"); return; }
        const c = echarts.init(el, null, { renderer: "svg" }); c.setOption(o); charts.push(c);
      });
      if ("ResizeObserver" in window) { const ro = new ResizeObserver(() => charts.forEach(c => c.resize())); document.querySelectorAll(".x-cv").forEach(el => ro.observe(el)); }
    }).catch(() => { document.querySelectorAll(".x-cv").forEach(el => (el.innerHTML = `<p class="x-empty">نمودار بارگذاری نشد؛ جدول داده را باز کنید.</p>`)); });
  }

  /* ---------------- assessment submission for consulting follow-up (only with contact consent) ---------------- */
  const CONSENT_TEXT = "اطلاعات و پاسخ‌های شما برای پیگیری و مشاوره برای تیم LignoX ارسال می‌شود.";
  function scanSummary() {
    let r = null; try { r = compute(); } catch (e) { r = null; }
    const I = (r && r.indices) || {}, idx = {}; Object.keys(I).forEach(k => { idx[k] = I[k] && Number.isFinite(I[k].value) ? Math.round(I[k].value) : null; });
    const doms = {}; Object.values((r && r.domains) || {}).forEach(d => { doms[d.id] = d.status === "ok" && Number.isFinite(d.score) ? Math.round(d.score) : null; });
    return { overall: idx.OHI != null ? idx.OHI : null, indices: idx, maturityLevel: r && r.maturity ? r.maturity.level || null : null, domains: doms, findings: r ? r.findings.slice(0, 5).map(f => f.title) : [] };
  }
  const leadFields = L => { const lead = {}; ["name", "org", "position", "mobile", "email", "orgPhone", "city", "website", "notes"].forEach(k => { if (L && L[k]) lead[k] = L[k]; }); return lead; };
  function sendAssessment(L) {
    if (!window.LX360Site || !L || !L.contact || state.demo || !state.completedAt) return Promise.resolve("skipped");
    return window.LX360Site.submit({ type: "scan", kind: "contact", assessmentId: state.assessmentId, intake: state.intake, lead: leadFields(L), answers: state.answers,
      summary: scanSummary(),
      modelVersion: state.modelVersion || (config && config.version) || null, completedAt: state.completedAt, consent: true, consentText: CONSENT_TEXT, consentAt: new Date().toISOString(), source: location.origin + "/360/" });
  }
  /* ---------------- finished report as PDF for the LignoX team (automatic; notice shown at start and on the results) ---------------- */
  let pdfBusy = false;
  function scheduleReport() {
    const S = window.LX360Site;
    if (pdfBusy || !S || !S.submitReport || !state || state.demo || !state.completedAt || !state.autoSend || new URLSearchParams(location.search).has("lxpdf")) return;
    if (S.reportSent("scan", state.assessmentId, state.completedAt)) return;
    pdfBusy = true;
    const id = state.assessmentId, at = state.completedAt;
    const run = () => (window.LX360Pdf ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/assets/v2/360/report-pdf.js?v=1"; s.onload = res; s.onerror = rej; document.head.appendChild(s); }))
      .then(() => window.LX360Pdf.fromPage("/360/report/", { margins: [13, 12, 13, 12], title: "LignoX 360 Scan — " + (state.intake.orgName || id) }))
      .then(pdf => {
        if (!state || state.assessmentId !== id || state.completedAt !== at) return "stale";
        const L = state.lead || {};
        return S.submitReport({ type: "scan", kind: "report", assessmentId: id, intake: state.intake, lead: L.contact ? leadFields(L) : {}, answers: state.answers, summary: scanSummary(),
          modelVersion: state.modelVersion || (config && config.version) || null, completedAt: at, consent: !!L.contact, notice: SEND_NOTE, source: location.origin + "/360/" }, pdf);
      })
      .catch(() => "failed").then(() => { pdfBusy = false; });
    setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 5000 }) : run()), 2500);
  }

  /* ---------------- lead form (§27) ---------------- */
  function leadForm(r) {
    const L = state.lead || {}, api = window.LIGNOX_API_URL;
    return `<form class="x-card x-lead" id="leadForm" novalidate>
      <p class="kicker">دریافت گزارش کامل</p><h3>گزارش اختصاصی سازمان شما آماده است.</h3>
      <p class="muted">برای دانلود مستقیم PDF، هیچ اطلاعات تماسی لازم نیست. فرم زیر فقط برای ارسال گزارش به ایمیل و/یا بررسی تخصصی توسط تیم LignoX است.</p>
      ${api ? "" : `<p class="x-warn" role="note"><b>ارسال آنلاین هنوز فعال نیست.</b> در این نسخه سایت، فرم چیزی برای ما یا ایمیل شما ارسال نمی‌کند. گزارش را از دکمه «دانلود PDF» بگیرید؛ برای بررسی تخصصی با شماره <a href="tel:${window.LIGNOX_CONTACT_TEL}"><span class="ltr">${window.LIGNOX_CONTACT_TEL_FA}</span></a> تماس بگیرید.</p>`}
      <div class="x-grid">
        <label class="x-field"><span>نام و نام خانوادگی</span><input name="name" autocomplete="name" value="${esc(L.name || "")}"/></label>
        <label class="x-field"><span>نام سازمان</span><input name="org" autocomplete="organization" value="${esc(L.org || state.intake.orgName || "")}"/></label>
        <label class="x-field"><span>سمت سازمانی</span><input name="position" autocomplete="organization-title" value="${esc(L.position || "")}"/></label>
        <label class="x-field"><span>شماره موبایل</span><input name="mobile" inputmode="tel" dir="ltr" autocomplete="tel" placeholder="09xx xxx xxxx / +…" value="${esc(L.mobile || "")}"/></label>
        <label class="x-field"><span>ایمیل</span><input name="email" type="email" dir="ltr" autocomplete="email" value="${esc(L.email || "")}"/></label>
        <label class="x-field"><span>تلفن سازمان <small>(اختیاری)</small></span><input name="orgPhone" inputmode="tel" dir="ltr" value="${esc(L.orgPhone || "")}"/></label>
        <label class="x-field"><span>استان و شهر <small>(اختیاری)</small></span><input name="city" value="${esc(L.city || "")}"/></label>
        <label class="x-field"><span>وب‌سایت سازمان <small>(اختیاری)</small></span><input name="website" dir="ltr" value="${esc(L.website || "")}"/></label>
        <label class="x-field x-wide"><span>توضیحات تکمیلی <small>(اختیاری)</small></span><textarea name="notes" rows="2">${esc(L.notes || "")}</textarea></label>
      </div>
      <label class="x-consent"><input type="checkbox" name="cEmail" ${L.email_ok ? "checked" : ""}/> <span>مایلم نسخه کامل گزارش عارضه‌یابی به ایمیل من ارسال شود.</span></label>
      <label class="x-consent"><input type="checkbox" name="cContact" aria-describedby="cContactNote" ${L.contact ? "checked" : ""}/> <span>مایلم تیم LignoX نتایج ارزیابی سازمان من را بررسی کرده و برای ارائه راهکار و مشاوره تخصصی با من تماس بگیرد.</span></label>
      <p class="x-hint" id="cContactNote">${CONSENT_TEXT}</p>
      <p class="x-hint">با انتخاب گزینه دوم، خلاصه نتایج و اطلاعات تماس شما برای بررسی تخصصی به تیم LignoX ارسال می‌شود. عدم رضایت تماس، مانع دریافت گزارش نیست. <a href="/privacy/#lignox-360">سیاست حریم خصوصی LignoX 360</a></p>
      <p class="x-err" id="leadErr" role="alert" hidden></p><p class="x-ok" id="leadOk" role="status" hidden></p>
      <div class="actions"><a class="btn btn-primary" href="/360/report/${state.demo ? "?demo=1" : ""}">دانلود PDF</a><button class="btn btn-ghost" type="submit">${api ? "ثبت درخواست" : "ثبت درخواست (پس از فعال‌شدن ارسال آنلاین)"}</button>
      ${api && localStorage.getItem("lx360.pendingLead") ? `<button class="btn btn-ghost" type="button" id="leadRetry">تلاش مجدد برای ارسال</button>` : ""}</div>
    </form>`;
  }
  function bindLead(r) {
    const f = document.getElementById("leadForm"), err = document.getElementById("leadErr"), ok = document.getElementById("leadOk");
    const read = () => { const d = new FormData(f), o = {}; ["name", "org", "position", "mobile", "email", "orgPhone", "city", "website", "notes"].forEach(k => (o[k] = (d.get(k) || "").trim())); o.email_ok = !!d.get("cEmail"); o.contact = !!d.get("cContact"); return o; };
    f.addEventListener("change", () => { state.lead = read(); save(); });
    f.addEventListener("submit", async e => {
      e.preventDefault(); err.hidden = ok.hidden = true;
      const L = read(); state.lead = L; save();
      const consents = { email: L.email_ok, contact: L.contact };
      if (!consents.email && !consents.contact) { ok.hidden = false; ok.textContent = "هیچ‌کدام از گزینه‌های ارسال انتخاب نشده است؛ اطلاعات تماسی ارسال نمی‌شود. گزارش را با «دانلود PDF» دریافت کنید."; return; }
      const errors = LX.validateLead(L, consents);
      if (Object.keys(errors).length) { err.hidden = false; err.textContent = Object.values(errors).join(" "); return; }
      const payload = LX.buildLeadPayload(compute(), state.intake, L, consents, { assessmentId: state.assessmentId, createdAt: state.createdAt, consentAt: new Date().toISOString() });
      const siteP = consents.contact ? sendAssessment(L) : Promise.resolve("skipped");
      const res = await LX.submitLead(payload, { endpoint: window.LIGNOX_API_URL, storage: localStorage });
      const sres = await siteP;
      if (res.status === "not_configured" && sres === "sent") { ok.hidden = false; ok.textContent = "اطلاعات و پاسخ‌های شما برای پیگیری و مشاوره به تیم LignoX ارسال شد."; }
      else if (res.status === "not_configured") { ok.hidden = false; ok.innerHTML = `ارسال آنلاین در این نسخه سایت فعال نیست و <b>اطلاعات تماس شما برای کسی ارسال نشد</b>. گزارش را از «دانلود PDF» بگیرید${consents.contact ? ` و برای بررسی تخصصی با <a href="tel:${window.LIGNOX_CONTACT_TEL}"><span class="ltr">${window.LIGNOX_CONTACT_TEL_FA}</span></a> تماس بگیرید` : ""}.`; }
      else if (res.status === "sent") { ok.hidden = false; ok.textContent = consents.email ? "درخواست ثبت شد. گزارش به ایمیل شما ارسال خواهد شد." : "درخواست ثبت شد."; }
      else { err.hidden = false; err.textContent = "ارسال در حال حاضر ممکن نشد. درخواست روی همین دستگاه نگه داشته شد تا دوباره تلاش کنید؛ گزارش PDF همچنان قابل دانلود است."; }
    });
    const retry = document.getElementById("leadRetry");
    if (retry) retry.addEventListener("click", async () => {
      const p = JSON.parse(localStorage.getItem("lx360.pendingLead") || "null"); if (!p) return;
      const res = await LX.submitLead(p.payload, { endpoint: window.LIGNOX_API_URL, storage: localStorage });
      ok.hidden = res.status !== "sent"; err.hidden = res.status === "sent";
      if (res.status === "sent") ok.textContent = "ارسال انجام شد."; else err.textContent = "ارسال هنوز ممکن نیست؛ بعداً دوباره تلاش کنید.";
    });
  }

  /* ---------------- demo (clearly labelled) ---------------- */
  function demoState() {
    const s = fresh(); s.demo = true; s.modelVersion = config.version; s.assessmentId = "DEMO-0000"; s.completedAt = new Date().toISOString();
    s.intake = { orgName: "سازمان نمایشی", industry: "furniture", businessType: "b2b", employees: "50-199", branches: "1", units: "4-7", productionType: "mto", monthlyOrders: "300-2000", role: "ceo", software: "excel", targetLevel: "3", criticalNeeds: ["production_planning"] };
    const spec = { production: 2, inventory: 2, procurement: 2, bpm: 2, sales: 3, data: 2, leadership: 3, strategy: 3, quality: 3, it: 3 };
    for (let g = 0; g < 200; g++) { const q = LX.scanQuestions(bank, s.intake, s.answers).find(x => !s.answers[x.id]); if (!q) break; const h = spec[q.category] || 4; const raw = q.reverseScoring ? 6 - h : h; s.answers[q.id] = { v: q.answerType === "choice" ? raw - 1 : raw }; }
    return s;
  }
})();
