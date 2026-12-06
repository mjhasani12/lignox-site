/* LignoX 360 v3 — assessment app: intake → questionnaire → results dashboard → report download. Client-side; state in localStorage. */
(function () {
  "use strict";
  const C = window.LXC, LX = window.LX360, { fa, esc } = C;
  const app = document.getElementById("x-app"), landing = document.getElementById("x-landing");
  const FS = window.LX_FORM_ENDPOINT || "https://formsubmit.co/ajax/mjhasani12@gmail.com";
  const ICON = n => (document.querySelector(`#ico-${n}`) || { innerHTML: "" }).innerHTML;
  let D = null, S = null, R = null;
  const params = new URLSearchParams(location.search);

  const REQUIRED = ["industry", "employees", "productionType", "software"];
  const INTAKE_ORDER = [["industry", "صنعت"], ["productionType", "نوع فعالیت"], ["employees", "تعداد کارکنان"], ["branches", "اندازه: تعداد سایت‌ها"], ["units", "اندازه: واحدهای سازمانی"], ["businessType", "نوع مشتری"], ["monthlyOrders", "حجم سفارش ماهانه"], ["role", "سمت پاسخ‌دهنده"], ["software", "سیستم‌های فعلی"], ["criticalNeeds", "قابلیت‌های حیاتی (اختیاری، چندانتخابی)"], ["targetLevel", "سطح بلوغ هدف برای ۱۲ ماه آینده"]];

  function newState() { return { assessmentId: LX.newAssessmentId(), createdAt: new Date().toISOString(), intake: {}, answers: {}, idx: 0 }; }
  const save = () => { if (S && !S.demo) C.saveState(S); };
  const questions = () => LX.scanQuestions(D.bank, S.intake, S.answers);
  const answeredCount = qs => qs.filter(q => S.answers[q.id]).length;

  function setMode(view) {
    document.body.classList.toggle("x-app-mode", view !== "landing");
    landing.hidden = view !== "landing"; app.hidden = view === "landing";
    scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }
  function go(view) { if (location.hash !== "#" + view) history.pushState(null, "", (params.get("demo") ? "?demo=1" : location.pathname.endsWith("/") ? "" : "") + "#" + view); route(); }

  /* ---------- intake ---------- */
  function viewIntake() {
    const it = D.bank.intake, v = S.intake;
    const group = (k, label) => {
      const multi = k === "criticalNeeds", req = REQUIRED.includes(k);
      return `<fieldset class="field x-fs" data-k="${k}"><legend>${esc(label)} ${req ? '<b class="req">*</b>' : '<small>(اختیاری)</small>'}</legend><div class="opts">${it[k].options.map(([val, lab]) => {
        const on = multi ? (v[k] || []).includes(val) : v[k] === val;
        return `<label class="opt"><input type="${multi ? "checkbox" : "radio"}" name="${k}" value="${esc(val)}"${on ? " checked" : ""}/><span>${esc(lab)}</span></label>`; }).join("")}</div><small class="err">این مورد را انتخاب کنید.</small></fieldset>`; };
    app.innerHTML = `<div class="x-shell narrow"><div class="x-steps-top">${stepper(1)}</div>
    <div class="x-panel"><p class="eyebrow">STEP 1 · ORGANIZATION PROFILE</p><h1 class="x-h">شناخت سازمان</h1><p class="lead">چند پرسش کوتاه تا سؤال‌ها با صنعت و اندازه سازمان شما متناسب شوند. نام سازمان اختیاری است و فقط روی گزارش شما نمایش داده می‌شود.</p>
    <form id="x-intake" class="form mt-4" novalidate>
    <div class="form-grid"><label class="field"><span>نام سازمان <small>(اختیاری)</small></span><input name="org" value="${esc(v.org || "")}" autocomplete="organization"/></label>
    <label class="field"><span>دغدغه اصلی شما <small>(اختیاری)</small></span><input name="concern" value="${esc(v.concern || "")}" placeholder="مثلاً تأخیر در تحویل سفارش‌ها"/></label></div>
    ${INTAKE_ORDER.map(([k, l]) => group(k, l)).join("")}
    <div class="x-nav"><a class="btn btn-ghost" href="${location.pathname}${params.get("demo") ? "?demo=1" : ""}">بازگشت</a><button class="btn btn-primary btn-lg" type="submit">ادامه به پرسشنامه ${ICON("arrow")}</button></div>
    </form><p class="note mt-3">${ICON("lock")} پاسخ‌ها فقط روی همین دستگاه ذخیره می‌شوند؛ مگر اینکه خودتان در پایان ارسال گزارش را انتخاب کنید.</p></div></div>`;
    const f = document.getElementById("x-intake");
    f.addEventListener("change", () => { readIntake(f); save(); });
    f.addEventListener("submit", e => { e.preventDefault(); readIntake(f); let bad = null;
      REQUIRED.forEach(k => { const fs = f.querySelector(`[data-k="${k}"]`); const ok = !!S.intake[k]; fs.classList.toggle("invalid", !ok); if (!ok && !bad) bad = fs; });
      if (bad) { bad.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
      save(); go("q"); });
  }
  function readIntake(f) {
    const fd = new FormData(f), v = {};
    INTAKE_ORDER.forEach(([k]) => { const all = fd.getAll(k); v[k] = k === "criticalNeeds" ? all : all[0] || ""; });
    v.org = (fd.get("org") || "").trim(); v.concern = (fd.get("concern") || "").trim(); S.intake = v;
  }
  function stepper(n) {
    return `<ol class="x-stepper">${["شناخت سازمان", "پرسشنامه", "تحلیل نتایج", "دریافت گزارش"].map((t, i) => `<li class="${i + 1 < n ? "done" : i + 1 === n ? "cur" : ""}"><span>${fa(i + 1)}</span>${t}</li>`).join("")}</ol>`;
  }

  /* ---------- questionnaire ---------- */
  function viewQ() {
    if (REQUIRED.some(k => !S.intake[k])) return go("intake");
    const qs = questions(); S.idx = C.clamp(S.idx || 0, 0, qs.length - 1);
    const q = qs[S.idx], dom = D.bank.domains[q.category], a = S.answers[q.id];
    const done = answeredCount(qs), pct = Math.round(100 * done / qs.length), remain = Math.max(1, Math.round((qs.length - done) * 14 / 60));
    const order = D.bank.domainOrder.filter(d => qs.some(x => x.category === d));
    const side = order.map(d => { const dq = qs.filter(x => x.category === d), dn = dq.filter(x => S.answers[x.id]).length, cur = d === q.category;
      return `<li class="${cur ? "cur" : dn === dq.length ? "done" : ""}"><button type="button" data-dom="${d}"><span class="x-dot">${dn === dq.length && !cur ? ICON("check") : ""}</span><span class="x-dn">${esc(D.bank.domains[d].name)}</span><small>${fa(dn)}/${fa(dq.length)}</small></button></li>`; }).join("");
    let opts;
    if (q.answerType === "choice") opts = D.bank.scales[q.scale].options.map((o, i) => [i, o.label, ""]);
    else opts = D.bank.scales[q.scale || "extent5"].labels.map((l, i) => [i + 1, l, fa(i + 1)]);
    const cards = opts.map(([val, lab, n]) => `<button type="button" class="x-ans${a && a.v === val && !a.dk && !a.na ? " on" : ""}" data-v="${val}" aria-pressed="${!!(a && a.v === val && !a.dk && !a.na)}">${n ? `<span class="x-n">${n}</span>` : ""}<span>${esc(lab)}</span>${ICON("check")}</button>`).join("");
    const gl = C.glossaryFor(q.text + " " + (q.help || ""));
    app.innerHTML = `<div class="x-shell q-shell"><div class="x-steps-top">${stepper(2)}</div>
    <div class="x-qgrid">
    <aside class="x-side" aria-label="حوزه‌های ارزیابی"><details class="x-side-d" ${matchMedia("(min-width:1024px)").matches ? "open" : ""}><summary><span>حوزه ${fa(order.indexOf(q.category) + 1)} از ${fa(order.length)} · <b>${esc(dom.name)}</b></span>${ICON("chev")}</summary><ol>${side}</ol></details></aside>
    <section class="x-q" aria-live="polite">
    <div class="x-progress"><div class="x-pbar"><i style="width:${pct}%"></i></div><div class="x-pmeta"><span>سؤال <b>${fa(S.idx + 1)}</b> از ${fa(qs.length)}</span><span>${fa(pct)}٪ تکمیل</span><span>${ICON("clock")} حدود ${fa(remain)} دقیقه باقی‌مانده</span><span class="x-saved">${ICON("check")} ذخیره خودکار</span></div></div>
    <div class="x-qcard"><div class="x-qtop"><span class="chip plain">${esc(dom.name)} · ${esc(q.subcategory || "")}</span>${q.reverseScoring ? '<span class="chip st-concept">سؤال معکوس</span>' : ""}</div>
    <h1 class="x-qt">${esc(q.text)}</h1>${q.help ? `<p class="x-help">${ICON("info")} ${esc(q.help)}</p>` : ""}
    <div class="x-answers" role="group" aria-label="گزینه‌های پاسخ">${cards}</div>
    <div class="x-alt">${q.allowDontKnow !== false ? `<button type="button" class="x-ghostopt${a && a.dk ? " on" : ""}" data-x="dk">نمی‌دانم</button>` : ""}${q.allowNotApplicable !== false ? `<button type="button" class="x-ghostopt${a && a.na ? " on" : ""}" data-x="na">به سازمان ما مرتبط نیست</button>` : ""}</div>
    ${gl.length ? `<details class="x-gloss"><summary>${ICON("book")} توضیح اصطلاحات</summary><dl>${gl.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></details>` : ""}
    </div>
    <div class="x-nav"><button type="button" class="btn btn-ghost" id="x-prev" ${S.idx === 0 ? "" : ""}>${S.idx === 0 ? "ویرایش اطلاعات سازمان" : "سؤال قبلی"}</button>
    ${S.idx === qs.length - 1 ? `<button type="button" class="btn btn-primary btn-lg" id="x-finish">مشاهده نتایج ${ICON("arrow")}</button>` : `<button type="button" class="btn btn-ink" id="x-next">سؤال بعدی ${ICON("arrow")}</button>`}</div>
    <p class="note">«نمی‌دانم» امتیاز را کم نمی‌کند، فقط میزان اطمینان ارزیابی را کاهش می‌دهد.</p>
    </section></div></div>`;
    const setA = val => { S.answers[q.id] = val; save(); setTimeout(() => { const n = questions(); if (S.idx < n.length - 1) { S.idx++; save(); viewQ(); } else viewQ(); }, 260); };
    app.querySelectorAll(".x-ans").forEach(b => b.addEventListener("click", () => { app.querySelectorAll(".x-ans,.x-ghostopt").forEach(x => x.classList.remove("on")); b.classList.add("on"); setA({ v: +b.dataset.v }); }));
    app.querySelectorAll(".x-ghostopt").forEach(b => b.addEventListener("click", () => { app.querySelectorAll(".x-ans,.x-ghostopt").forEach(x => x.classList.remove("on")); b.classList.add("on"); setA(b.dataset.x === "dk" ? { dk: true } : { na: true }); }));
    app.querySelectorAll("[data-dom]").forEach(b => b.addEventListener("click", () => { const i = questions().findIndex(x => x.category === b.dataset.dom); if (i >= 0) { S.idx = i; save(); viewQ(); } }));
    document.getElementById("x-prev").onclick = () => { if (S.idx === 0) go("intake"); else { S.idx--; save(); viewQ(); } };
    const nx = document.getElementById("x-next"); if (nx) nx.onclick = () => { S.idx++; save(); viewQ(); };
    const fin = document.getElementById("x-finish"); if (fin) fin.onclick = () => go("results");
    document.onkeydown = e => { if (location.hash !== "#q" || e.target.closest("input,textarea")) return; const k = e.key.replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)); const b = app.querySelector(`.x-ans[data-v="${q.answerType === "choice" ? k - 1 : k}"]`); if (b && /^[1-5]$/.test(k)) b.click(); };
  }

  /* ---------- results dashboard ---------- */
  function kpiTiles(R) {
    return C.IDX_ORDER.map(([k, name, en]) => { const iv = C.indexVal(R, k); const v = iv.value;
      const sub = k === "OMI" ? `سطح ${fa(R.maturity.level)} · ${esc(R.maturity.name)}` : k === "DCI" ? esc(R.confidence.level) : k === "LFI" ? esc(R.fit.title || "") : esc(C.bandLabel(v));
      return `<div class="x-kpi" data-tip="${esc(name)}: ${v == null ? "داده ناکافی" : fa(v) + " از ۱۰۰"}"><span class="kicker">${en}</span><small>${esc(name)}</small><b style="color:${C.color(v)}">${v == null ? "—" : fa(v)}<i>/۱۰۰</i></b><span class="x-kbar"><i style="width:${v || 0}%;background:${C.color(v)}"></i></span><em>${sub}</em></div>`; }).join("");
  }
  function viewResults() {
    const qs = questions(); if (!answeredCount(qs)) return go("q");
    R = C.compute(D, S); const cl = C.classify(R), types = D.bank.solutionTypes;
    const notCovered = R.fit.needs.filter(n => n.coverage === 0), covered = R.fit.needs.filter(n => n.coverage > 0);
    const charts = [
      C.card({ id: "c-radar", title: "پروفایل ۲۰ حوزه سازمانی", en: "RADAR", unit: "امتیاز ۰ تا ۱۰۰", legend: [["#BD9055", "وضعیت فعلی"], ["#4F7385", "سطح هدف", 1]], svg: C.radar(R), note: `قوی‌ترین حوزه‌ها: ${esc(R.strengths.slice(0, 3).map(s => s.name).join("، ") || "—")}. حوزه‌های داخل خط‌چین هدف، اولویت بهبودند.` }),
      C.card({ id: "c-heat", title: "نقشه حرارتی حوزه × چرخه مدیریت", en: "HEATMAP", unit: "امتیاز ۰ تا ۱۰۰", legend: [["#B4442E", "ضعیف"], ["#C68A1E", "نیازمند بهبود"], ["#4F7385", "قابل قبول"], ["#2E8B62", "قوی"]], svg: C.heatmap(R), note: "ستون «تعریف» نشان می‌دهد کارها مشخص شده‌اند؛ «اندازه‌گیری» و «بهبود» نشان می‌دهند سازمان از داده برای اصلاح استفاده می‌کند یا نه. «—» یعنی داده کافی نیست." }),
      C.card({ id: "c-gap", title: "تحلیل شکاف تا سطح هدف", en: "GAP ANALYSIS", unit: "امتیاز", legend: [["#BD9055", "امتیاز فعلی"], ["#4F7385", `هدف (${fa(R.target.score)})`]], svg: C.gap(R), note: "بیشترین شکاف‌ها در بالای نمودارند؛ نقطه شروع منطقی برنامه بهبود." }),
      C.pareto(R) && C.card({ id: "c-pareto", title: "پارتو عارضه‌ها", en: "PARETO", unit: "شدت ۰ تا ۱۰۰ / درصد تجمعی", legend: [["#B4442E", "حیاتی"], ["#C68A1E", "مهم"], ["#4F7385", "درصد تجمعی"]], svg: C.pareto(R), note: "چند عارضه اول بخش بزرگی از شدت کل را تشکیل می‌دهند؛ تمرکز را آنجا بگذارید." }),
      C.impactMatrix(R) && C.card({ id: "c-impact", title: "ماتریس ریسک: اثر × فوریت", en: "IMPACT · URGENCY", unit: "امتیاز ۰ تا ۱۰۰", legend: [["#B4442E", "عارضه حیاتی"], ["#C68A1E", "عارضه مهم"]], svg: C.impactMatrix(R), note: "عارضه‌های ربع بالا-راست، اولویت اول اقدام‌اند. شماره‌ها مطابق فهرست عارضه‌هاست." }),
      C.card({ id: "c-erp", title: "ضرورت ERP در برابر آمادگی استقرار", en: "ERP NECESSITY × READINESS", unit: "شاخص ۰ تا ۱۰۰", svg: C.erpMatrix(R), note: `<b>${esc(R.erp.title)}</b> — ${esc(R.erp.next || "")}` }),
      C.donut(R, types) && C.card({ id: "c-sol", title: "توزیع نوع راهکارهای پیشنهادی", en: "SOLUTION MIX", unit: "تعداد راهکار", svg: C.donut(R, types), note: "سهم راهکارهای غیرنرم‌افزاری نشان می‌دهد چه بخشی از مسئله با مدیریت و فرایند حل می‌شود." }),
      C.card({ id: "c-alt", title: "گزینه‌های فناوری و راهکار", en: "TECHNOLOGY ALTERNATIVES", unit: "تناسب ۰ تا ۱۰۰", svg: C.bars(R.alternatives.map(a => ({ label: a.name, sub: a.reason, value: a.value, badge: a.suitability }))), note: "نتیجه الزاماً خرید ERP نیست؛ گزینه‌های ساده‌تر هم با همان معیار سنجیده شده‌اند." }),
      R.fit.notApplicable ? null : C.card({ id: "c-fit", title: "تحلیل تناسب LignoX با نیازها", en: "LIGNOX FIT", unit: "پوشش نیاز", legend: [["#2E8B62", "پوشش داده می‌شود"], ["#B4442E", "پوشش داده نمی‌شود / تأییدنشده"]], svg: C.bars(R.fit.needs.map(n => ({ label: n.name, sub: n.critical ? "نیاز حیاتی" : "", value: n.coverage * 100, c: n.coverage ? "#2E8B62" : "#B4442E", badge: n.statusLabel }))), note: `پوشش وزنی ${fa(R.fit.coverage)}٪. ${notCovered.length ? "نیازهای پوشش‌داده‌نشده باید با راهکار دیگری تأمین شوند." : ""}` }),
      R.consulting.length ? C.card({ id: "c-cons", title: "نقشه فرصت‌های مشاوره", en: "CONSULTING MAP", unit: "شدت نیاز ۰ تا ۱۰۰", svg: C.bars(R.consulting.map(c => ({ label: c.name, sub: c.domains.join("، "), value: c.intensity }))), note: "خدمات مرتبط با بیشترین شدت نیاز؛ جزئیات در صفحه خدمات مشاوره." }) : null,
      C.gantt(R) && C.card({ id: "c-gantt", title: "نقشه راه تحول (گانت)", en: "ROADMAP · GANTT", unit: "روز", legend: [["#B4442E", "P0"], ["#C68A1E", "P1"], ["#4F7385", "P2"]], svg: C.gantt(R), wide: true, note: "افق‌ها پیشنهادی‌اند و پس از اعتبارسنجی یافته‌ها نهایی می‌شوند." }),
      C.card({ id: "c-conf", title: "تحلیل اطمینان ارزیابی", en: "CONFIDENCE", unit: "شاخص ۰ تا ۱۰۰", svg: `<div class="conf">${C.gauge(R.confidence.value)}<ul>${R.confidence.reasons.map(r => `<li>${esc(r)}</li>`).join("")}<li>تکمیل پاسخ‌ها: ${fa(R.confidence.completeness)}٪</li></ul></div>`, note: "نمودارهای وابسته به داده تاریخی یا چند پاسخ‌دهنده (مثل شکاف دیدگاه مدیران) در ارزیابی تک‌نفره نمایش داده نمی‌شوند." })
    ].filter(Boolean).join("");
    const qa = [
      ["وضعیت فعلی سازمان چگونه است؟", `سلامت سازمان ${fa(R.indices.OHI.value)} از ۱۰۰ (${C.bandLabel(R.indices.OHI.value)}) و بلوغ در سطح ${fa(R.maturity.level)} — «${esc(R.maturity.name)}».`],
      ["نقاط قوت؟", esc(R.strengths.slice(0, 5).map(s => s.name).join("، ") || "حوزه قوی مشخصی دیده نشد.")],
      ["مهم‌ترین عارضه‌ها؟", esc(R.findings.slice(0, 4).map(f => f.title).join("؛ ") || "عارضه حیاتی دیده نشد.")],
      ["مشکلات مدیریتی / فرایندی / فناورانه؟", `مدیریتی: ${fa(cl.management.length)} · فرایندی: ${fa(cl.process.length)} · فناورانه: ${fa(cl.technology.length)}`],
      ["آیا واقعاً به ERP نیاز دارد؟", `ضرورت ERP ${fa(R.erp.necessity)} از ۱۰۰ — ${esc(R.erp.title)}.`],
      ["آیا برای استقرار ERP آماده است؟", `آمادگی ${fa(R.erp.readiness)} از ۱۰۰. ${esc((R.erp.why || [])[1] || "")}`],
      ["آیا راهکارهای ساده‌تر مناسب‌ترند؟", esc(R.alternatives.filter(a => a.value >= 60).map(a => `${a.name} (${a.suitability})`).join("، ") || "گزینه ساده‌تر مناسبی برجسته نشد.")],
      ["LignoX کدام نیازها را پوشش می‌دهد / نمی‌دهد؟", R.fit.notApplicable ? "برای این نوع سازمان، LignoX گزینه مناسبی نیست." : `پوشش: ${esc(covered.map(n => n.name).join("، ") || "—")}. خارج از پوشش: ${esc(notCovered.map(n => n.name).join("، ") || "موردی نیست")}.`],
      ["چه خدمات مشاوره‌ای مفید است؟", esc(R.consulting.map(c => c.name).join("، ") || "—")]];
    app.innerHTML = `<div class="x-shell wide"><div class="x-steps-top">${stepper(3)}</div>
    <header class="x-rhead"><div><p class="eyebrow">STEP 3 · EXECUTIVE ANALYTICS</p><h1 class="x-h">تحلیل نتایج${S.intake.org ? " — " + esc(S.intake.org) : ""}</h1><p class="muted small">شناسه گزارش <span class="mono">${esc(S.assessmentId)}</span> · ${esc(R.label)}${S.demo ? ' · <span class="chip st-demo">داده نمایشی</span>' : ""}</p></div>
    <div class="btn-row"><button class="btn btn-ghost" id="x-edit">ویرایش پاسخ‌ها</button><button class="btn btn-primary" id="x-dl">دریافت گزارش کامل ${ICON("arrow")}</button></div></header>
    <section class="x-sec"><h2 class="x-sh">Executive Overview</h2><div class="x-kpis">${kpiTiles(R)}</div>
    <div class="x-verdict"><div><span class="kicker">ERP VERDICT</span><b>${esc(R.erp.title)}</b><p>${esc((R.erp.why || []).join(" "))}</p></div><div><span class="kicker">KEY STATEMENTS</span><ul>${R.statements.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div></div></section>
    <section class="x-sec"><h2 class="x-sh">پاسخ‌های مدیریتی</h2><div class="x-qa">${qa.map(([q, a]) => `<div><b>${q}</b><p>${a}</p></div>`).join("")}</div></section>
    <section class="x-sec"><h2 class="x-sh">Organizational Analytics</h2><div class="x-charts">${charts}</div></section>
    <section class="x-sec"><h2 class="x-sh">عارضه‌ها و ریشه‌های احتمالی</h2><div class="x-find">${R.findings.map((f, i) => `<article class="card"><div class="card-top"><span class="x-num">${fa(i + 1)}</span><span class="chip ${f.critical ? "st-demo" : "st-beta"}">${f.critical ? "حیاتی" : "مهم"} · شدت ${fa(f.severity)}</span></div><h3>${esc(f.title)}</h3><p>${esc(f.description)}</p><h4 class="mt-2">ریشه‌های احتمالی <small class="muted">(فرضیه، نیازمند اعتبارسنجی)</small></h4><ul class="feature-list mt-1">${f.hypotheses.slice(0, 4).map(h => `<li>${esc(h)}</li>`).join("")}</ul><p class="note mt-2"><b>KPI پیشنهادی:</b> ${esc(f.kpis.slice(0, 3).join("، "))}</p></article>`).join("") || '<div class="state"><b>عارضه حیاتی شناسایی نشد</b><span>برای تحلیل عمیق‌تر، ارزیابی تخصصی پیشنهاد می‌شود.</span></div>'}</div></section>
    <section class="x-sec"><div class="cta-band x-cta"><div><h2 style="color:#fff">گزارش اختصاصی سازمان شما آماده است.</h2><p style="color:#C9D0D3" class="mt-1">گزارش PDF در قالب A4 با جلد، فهرست، نمودارها، نقشه راه و KPIها.</p></div><button class="btn btn-primary btn-lg" id="x-dl2">دریافت گزارش ${ICON("arrow")}</button></div>
    <p class="disclaimer mt-3">این ارزیابی اولیه و مبتنی بر دیدگاه یک پاسخ‌دهنده است و با مدل پیشنهادی و نیازمند اعتبارسنجی محاسبه شده است. نتیجه الزاماً به پیشنهاد LignoX منتهی نمی‌شود.</p></section></div>`;
    document.getElementById("x-edit").onclick = () => { S.idx = 0; save(); go("q"); };
    document.getElementById("x-dl").onclick = document.getElementById("x-dl2").onclick = () => go("download");
  }

  /* ---------- download / consent / email ---------- */
  function reportUrl() { return C.BASE + "/360/report/" + (S.demo ? "?demo=1" : ""); }
  function viewDownload() {
    R = R || C.compute(D, S); const L = S.lead || {};
    const org = S.intake.org || "سازمان شما";
    app.innerHTML = `<div class="x-shell"><div class="x-steps-top">${stepper(4)}</div>
    <div class="x-dlgrid">
    <div class="x-mock" aria-hidden="true">
      <div class="pdf p3"><div class="pdf-h"></div><div class="pdf-l w60"></div><div class="pdf-chart"></div><div class="pdf-l"></div><div class="pdf-l w80"></div></div>
      <div class="pdf p2"><div class="pdf-h"></div><div class="pdf-kpis"><i></i><i></i><i></i><i></i></div><div class="pdf-l"></div><div class="pdf-l w70"></div><div class="pdf-l w50"></div></div>
      <div class="pdf p1"><img src="${C.BASE}/assets/v3/img/logo-light.webp" alt=""/><span class="kicker">LIGNOX 360 · ENTERPRISE DIAGNOSTIC REPORT</span><b>گزارش عارضه‌یابی سازمانی</b><em>${esc(org)}</em><small>${esc(S.assessmentId)}</small><span class="pdf-conf">محرمانه</span></div>
    </div>
    <div class="x-panel">
    <p class="eyebrow">STEP 4 · YOUR REPORT</p><h1 class="x-h">گزارش اختصاصی سازمان شما آماده است.</h1>
    <p class="lead">گزارش A4 شامل خلاصه مدیریتی، ۸ شاخص کلیدی، تحلیل حوزه‌ها، عارضه‌ها و ریشه‌ها، تحلیل ERP، تناسب LignoX، نقشه راه، گانت و اقدامات ۳۰/۹۰/۱۸۰/۳۶۵ روزه.</p>
    <div class="btn-row mt-3"><a class="btn btn-primary btn-lg" href="${reportUrl()}" target="_blank" rel="noopener" id="x-pdf">${ICON("download")} دانلود PDF</a><a class="btn btn-ghost" href="${reportUrl()}" target="_blank" rel="noopener">پیش‌نمایش گزارش</a></div>
    <p class="hint mt-1">برای دانلود مستقیم هیچ اطلاعات تماسی لازم نیست.</p>
    <hr class="divider mt-4"/>
    <form id="x-lead" class="form mt-4" novalidate>
    <h2 class="x-sh" style="margin:0">ارسال گزارش، بررسی تخصصی یا جلسه مشاوره</h2>
    <div class="form-grid">
    <label class="field"><span>نام و نام خانوادگی</span><input name="name" value="${esc(L.name || "")}" autocomplete="name"/><small class="err"></small></label>
    <label class="field"><span>نام سازمان</span><input name="org" value="${esc(L.org || S.intake.org || "")}" autocomplete="organization"/><small class="err"></small></label>
    <label class="field"><span>سمت</span><input name="position" value="${esc(L.position || "")}" autocomplete="organization-title"/></label>
    <label class="field"><span>شماره تماس <small>(فقط برای تماس مشاوره‌ای)</small></span><input name="mobile" type="tel" dir="ltr" inputmode="tel" value="${esc(L.mobile || "")}" autocomplete="tel"/><small class="err"></small></label>
    <label class="field wide"><span>ایمیل</span><input name="email" type="email" dir="ltr" value="${esc(L.email || "")}" autocomplete="email"/><small class="err"></small></label>
    </div>
    <label class="check"><input type="checkbox" name="c_email"/><span><b>خلاصه گزارش به ایمیل من ارسال شود.</b><br/><small class="muted">ارسال از طریق سرویس FormSubmit انجام می‌شود و یک نسخه از همین درخواست (ایمیل، نام، سازمان و خلاصه امتیازها) برای ثبت به ایمیل LignoX هم می‌رسد.</small></span></label>
    <label class="check"><input type="checkbox" name="c_contact"/><span><b>درخواست بررسی تخصصی و تماس مشاوره‌ای دارم.</b><br/><small class="muted">با این رضایت، خلاصه نتایج، شناسه گزارش و اطلاعات تماس شما برای بنیان‌گذار LignoX ارسال می‌شود تا برای بررسی تخصصی یا جلسه مشاوره تماس بگیرد.</small></span></label>
    <label class="field" id="x-meet" hidden><span>نوع درخواست</span><select name="kind"><option>بررسی تخصصی نتایج</option><option>جلسه مشاوره</option><option>دمو LignoX</option></select></label>
    <input class="hp" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true"/>
    <button class="btn btn-ink btn-lg" type="submit">ارسال</button>
    <div class="form-status" role="status" aria-live="polite"></div>
    <p class="hint">دو رضایت مستقل از هم هستند. <a href="${C.BASE}/privacy/">حریم خصوصی</a></p>
    </form></div></div></div>`;
    const f = document.getElementById("x-lead");
    f.c_contact.addEventListener("change", () => (document.getElementById("x-meet").hidden = !f.c_contact.checked));
    f.addEventListener("submit", submitLead);
  }
  function summaryText() {
    const ix = C.IDX_ORDER.map(([k, n]) => `${n}: ${C.indexVal(R, k).value == null ? "—" : C.indexVal(R, k).value}`).join(" | ");
    return { ix, erp: R.erp.title, fit: R.fit.title + " (" + R.fit.coverage + "%)", top: R.findings.slice(0, 5).map(f => f.title).join(" ؛ ") };
  }
  async function submitLead(e) {
    e.preventDefault();
    const f = e.target, out = f.querySelector(".form-status"), btn = f.querySelector('button[type="submit"]');
    const form = { name: f.name.value.trim(), org: f.org.value.trim(), position: f.position.value.trim(), mobile: f.mobile.value.trim(), email: f.email.value.trim() };
    const consents = { email: f.c_email.checked, contact: f.c_contact.checked };
    f.querySelectorAll(".field").forEach(x => x.classList.remove("invalid"));
    if (!consents.email && !consents.contact) { out.className = "form-status alert warn"; out.textContent = "برای ارسال، حداقل یکی از دو گزینه را انتخاب کنید. دانلود PDF به ارسال نیازی ندارد."; return; }
    const errs = LX.validateLead(form, consents);
    if (Object.keys(errs).length) { Object.entries(errs).forEach(([k, m]) => { const el = f[k]; if (el) { const fl = el.closest(".field"); fl.classList.add("invalid"); fl.querySelector(".err").textContent = m; } }); out.className = "form-status alert err"; out.textContent = "لطفاً موارد مشخص‌شده را اصلاح کنید."; return; }
    if (f._honey.value) return;
    S.lead = Object.assign({}, form, consents); save();
    const sm = summaryText();
    const data = { _template: "table", _captcha: "false", "شناسه گزارش": S.assessmentId, "تاریخ": new Date().toLocaleString("fa-IR"), "شاخص‌ها": sm.ix, "نتیجه ERP": sm.erp, "تناسب LignoX": sm.fit, "عارضه‌های اصلی": sm.top, "نسخه مدل": R.modelVersion };
    if (S.demo) data["توجه"] = "ارزیابی با داده نمایشی (demo)";
    if (consents.contact) {
      Object.assign(data, { _subject: `LignoX 360 — درخواست ${f.kind.value} — ${form.org} — ${S.assessmentId}`, "نوع درخواست": f.kind.value, name: form.name, "سازمان": form.org, "سمت": form.position, "تلفن": LX.normPhone(form.mobile), email: form.email || "",
        "صنعت/اندازه": [S.intake.industry, S.intake.employees, S.intake.productionType, S.intake.software].join(" / "), "دغدغه اصلی": S.intake.concern || "", "خدمات مشاوره مرتبط": R.consulting.map(c => c.name).join("، "),
        "نیازهای خارج از پوشش LignoX": R.fit.needs.filter(n => n.coverage === 0).map(n => n.name).join("، "), "داخلی (SOS/COS/Lead)": `${R.internal.SOS}/${R.internal.COS}/${R.internal.leadClass}`, "رضایت تماس": "بله — " + new Date().toISOString() });
    } else Object.assign(data, { _subject: `LignoX 360 — ارسال خلاصه گزارش به کاربر — ${S.assessmentId}`, name: form.name, "سازمان": form.org, email: form.email, "رضایت تماس": "خیر (فقط ارسال ایمیل)" });
    if (consents.email) data._autoresponse = `گزارش LignoX 360 — ${form.org}\nشناسه: ${S.assessmentId}\n\n${sm.ix.replace(/ \| /g, "\n")}\n\nنتیجه ERP: ${sm.erp}\nتناسب LignoX: ${sm.fit}\nعارضه‌های اصلی: ${sm.top}\n\nگزارش کامل PDF را از صفحه نتایج در lignox.ir/360 دانلود کنید.\nاین ارزیابی اولیه و مبتنی بر دیدگاه پاسخ‌دهنده است.`;
    else delete data.email;
    btn.classList.add("is-loading"); out.className = "form-status alert info"; out.textContent = "در حال ارسال…";
    try {
      const r = await fetch(FS, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(data) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && String(j.success) === "true") {
        out.className = "form-status alert ok";
        out.textContent = (consents.contact ? "درخواست شما برای بنیان‌گذار LignoX ارسال شد. " : "") + (consents.email ? "خلاصه گزارش به ایمیل شما ارسال می‌شود (پوشه Spam را هم بررسی کنید)." : "");
        S.lead.sentAt = new Date().toISOString(); save();
      } else throw new Error(j.message || "HTTP " + r.status);
    } catch (err) {
      out.className = "form-status alert err";
      out.innerHTML = `ارسال انجام نشد: ${esc(String(err.message || err))}<br/>اطلاعات شما ذخیره شد؛ می‌توانید دوباره تلاش کنید یا مستقیم تماس بگیرید: <a href="tel:+989379196117">۰۹۳۷۹۱۹۶۱۱۷</a>. دانلود PDF همچنان در دسترس است.`;
    } finally { btn.classList.remove("is-loading"); }
  }

  /* ---------- routing ---------- */
  function route() {
    const h = location.hash.replace("#", "");
    document.onkeydown = null;
    if (!["intake", "q", "results", "download"].includes(h)) { setMode("landing"); return updateResume(); }
    if (!S) S = newState();
    setMode(h);
    ({ intake: viewIntake, q: viewQ, results: viewResults, download: viewDownload })[h]();
  }
  function updateResume() {
    const st = C.loadState(), b = document.getElementById("x-resume");
    if (b && st && Object.keys(st.answers || {}).length && !params.get("demo")) { b.hidden = false; b.textContent = `ادامه ارزیابی قبلی (${fa(Object.keys(st.answers).length)} پاسخ)`; }
  }
  async function init() {
    try { D = await C.loadData(); } catch (e) { app.hidden = false; app.innerHTML = `<div class="x-shell"><div class="state error"><b>بارگذاری بانک سؤالات انجام نشد</b><span>${esc(e.message)}</span><button class="btn btn-ghost" onclick="location.reload()">تلاش دوباره</button></div></div>`; return; }
    if (params.get("demo")) S = await C.demoState(); else S = C.loadState();
    C.initTips(document);
    document.querySelectorAll("[data-x-start]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); if (!params.get("demo")) { S = newState(); save(); } go("intake"); }));
    const rb = document.getElementById("x-resume"); if (rb) rb.addEventListener("click", () => { S = C.loadState(); const qs = questions(); go(answeredCount(qs) >= qs.length ? "results" : REQUIRED.some(k => !S.intake[k]) ? "intake" : "q"); });
    addEventListener("popstate", route); addEventListener("hashchange", route);
    route();
  }
  init();
})();
