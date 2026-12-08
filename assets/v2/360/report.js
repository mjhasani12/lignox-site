/* LignoX 360 — client-side report (print → A4 PDF). Built only from the answers stored in this browser. */
(() => {
  "use strict";
  const LX = window.LX360, CH = window.LX360Charts, fa = CH.fa, esc = CH.esc;
  const root = document.getElementById("report"), btn = document.getElementById("rpPrint");
  const demo = new URLSearchParams(location.search).get("demo") === "1";
  let state = null;
  try { state = JSON.parse(demo ? sessionStorage.getItem("lx360.demo") : localStorage.getItem("lx360.state.v1")); } catch (e) { state = null; }
  if (!state || !state.completedAt) {
    root.innerHTML = `<section class="pg"><h2>گزارشی برای نمایش وجود ندارد</h2><p>گزارش LignoX 360 فقط از پاسخ‌هایی ساخته می‌شود که روی همین مرورگر ثبت شده‌اند. ابتدا ارزیابی را کامل کنید.</p><p><a href="/360/">رفتن به LignoX 360</a></p></section>`;
    btn.textContent = "گزارشی وجود ندارد"; return;
  }
  const D = "/assets/v2/360/data/";
  Promise.all(["question-bank.v1.json", "capability-registry.v1.json", ({"0.2.0": "model-config.v2.json", "0.2.1": "model-config.v3.json"}[state.modelVersion] || "model-config.v1.json")].map(f => fetch(D + f).then(r => r.json())))
    .then(([bank, registry, config]) => build(bank, registry, config))
    .catch(() => { root.innerHTML = `<section class="pg"><h2>بارگذاری مدل ممکن نشد</h2><p>اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></section>`; });

  function slug(s) { return String(s || "Organization").trim().replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "-").slice(0, 40) || "Organization"; }

  function build(bank, registry, config) {
    const r = LX.computeAll(bank, registry, config, state.intake, state.answers, { contactConsent: !!(state.lead && state.lead.contact) });
    const I = r.indices, T = bank.solutionTypes, lead = state.lead || {}, intake = state.intake || {};
    const org = intake.orgName || lead.org || "سازمان مورد ارزیابی";
    const fname = `LignoX-360-${slug(intake.orgName || lead.org)}-${state.assessmentId}`;
    document.title = fname; document.getElementById("rpName").textContent = fname + ".pdf";
    const date = new Date(state.completedAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
    const optLabel = (k, v) => { const f = bank.intake[k]; const o = f && f.options.find(x => x[0] === v); return o ? o[1] : "—"; };
    const idxRow = i => `<tr><td class="mono">${i.key}</td><td>${esc(i.name)}</td><td>${i.value == null ? ({ insufficient: "اطلاعات ناکافی", "not-applicable": "موضوعیت ندارد", "multi-respondent-only": "فقط در ارزیابی چندپاسخ‌دهنده" }[i.status] || "—") : fa(i.value)}</td></tr>`;
    const tile = (k, n, v, sub) => `<div class="tile"><div class="k">${k}</div><div class="n">${esc(n)}</div><div class="v">${v == null ? '<span class="na">اطلاعات ناکافی</span>' : fa(v) + "<small>/۱۰۰</small>"}</div>${sub ? `<div class="n">${sub}</div>` : ""}</div>`;
    const byType = types => { const out = []; r.findings.forEach(f => f.solutions.filter(s => types.includes(s.type)).forEach(s => out.push(`${s.text} <span class="badge">${esc(f.domainName)}</span>`))); return out.length ? `<ul>${[...new Set(out)].map(x => `<li>${x}</li>`).join("")}</ul>` : `<p>اقدامی در این دسته از پاسخ‌ها استخراج نشد.</p>`; };
    const hz = ["فوری", "۳۰ روزه", "۹۰ روزه", "۱۸۰ روزه", "۳۶۵ روزه"];
    const kpis = [...new Set(r.findings.flatMap(f => f.kpis))].slice(0, 14);
    const sections = [
      "خلاصه مدیریتی", "شاخص‌ها و سطح بلوغ", "تحلیل حوزه‌های ارزیابی‌شده و نمودار راداری", "نقشه حرارتی و تحلیل شکاف", "پارتو و ماتریس اثر و فوریت",
      "نقاط قوت، عارضه‌های اصلی و ریشه‌های احتمالی", "فرصت‌های بهبود و اقدامات پیشنهادی", "تحلیل ضرورت و آمادگی ERP و گزینه‌های جایگزین",
      "تحلیل تناسب و محدودیت‌های LignoX", "خدمات مشاوره‌ای پیشنهادی", "نقشه راه تحول و گانت اقدامات", "KPIهای پیشنهادی", "محدودیت‌ها و میزان اطمینان", "اطلاعات تماس"];
    root.innerHTML = `
<section class="pg cover">
  <div class="cover-top"><img src="/assets/p7/logo-white.webp" alt="LignoX" /><div class="ttl">گزارش عارضه‌یابی اولیه سازمان<br/>LignoX 360 Scan</div><div class="en">ENTERPRISE DIAGNOSTIC · DIAGNOSIS BEFORE PRESCRIPTION</div></div>
  <div class="cover-body">
    ${demo || state.demo ? `<p class="note"><b>داده نمایشی</b> — این گزارش از یک سازمان فرضی ساخته شده است.</p>` : ""}
    <div class="org">${esc(org)}</div>
    <dl class="kv">
      ${lead.name ? `<dt>پاسخ‌دهنده</dt><dd>${esc(lead.name)}</dd>` : ""}
      <dt>سمت / نقش</dt><dd>${esc(lead.position || optLabel("role", intake.role))}</dd>
      <dt>تاریخ ارزیابی</dt><dd>${date}</dd>
      <dt>شناسه گزارش</dt><dd class="mono">${esc(state.assessmentId)}</dd>
      <dt>نسخه مدل</dt><dd class="mono">${esc(r.modelId)} ${esc(r.modelVersion)} · bank ${esc(r.bankVersion)} · registry ${esc(r.registryVersion)}</dd>
      <dt>سطح ارزیابی</dt><dd>Scan — ارزیابی اولیه تک‌پاسخ‌دهنده</dd>
    </dl>
    <p class="note mt">${esc(r.label)}. این سند جایگزین حسابرسی، ارزیابی چندمنبعی یا مشاوره حضوری نیست.</p>
    <h3>فهرست مطالب</h3><ol class="toc">${sections.map(s => `<li>${s}</li>`).join("")}</ol>
    <div class="cover-foot"><div><b class="conf">محرمانه — تهیه‌شده برای سازمان مورد ارزیابی</b><br/>lignox.ir · <span class="mono">${window.LIGNOX_CONTACT_TEL_FA || ""}</span></div><img src="/assets/img/logo.jpg" alt="LignoX" style="width:auto;height:14mm" /></div>
  </div>
</section>

<section class="pg">
  <h2>۱. خلاصه مدیریتی</h2>
  <div class="tiles">${tile("OHI", I.OHI.name, I.OHI.value)}${tile("OMI", I.OMI.name, I.OMI.value, r.maturity.level ? "سطح " + fa(r.maturity.level) + ": " + esc(r.maturity.name) : "")}${tile("ENI", I.ENI.name, I.ENI.value)}${tile("ERI", I.ERI.name, I.ERI.value)}
  ${tile("DMI", I.DMI.name, I.DMI.value)}${tile("ARI", I.ARI.name, I.ARI.value)}${I.LFI.value == null ? `<div class="tile"><div class="k">LFI</div><div class="n">${esc(I.LFI.name)}</div><div class="v"><span class="na">${I.LFI.status === "insufficient" ? "اطلاعات ناکافی" : "موضوعیت ندارد"}</span></div></div>` : tile("LFI", I.LFI.name, I.LFI.value)}${tile("DCI", "شاخص اطمینان تشخیص", r.confidence.value, "اطمینان: " + r.confidence.level)}</div>
  <h3>جمع‌بندی صریح</h3><ul>${r.statements.map(s => `<li>${esc(s)}</li>`).join("") || "<li>نتیجه‌گیری صریحی به دست نیامد.</li>"}</ul>
  <dl class="kv"><dt>تشخیص ERP</dt><dd>${esc(r.erp.title)}</dd><dt>تناسب LignoX</dt><dd>${esc(r.fit.title)}</dd><dt>مهم‌ترین عارضه‌ها</dt><dd>${r.findings.slice(0, 3).map(f => esc(f.title)).join("؛ ") || "عارضه قابل توجهی دیده نشد"}</dd>
  <dt>دغدغه اعلام‌شده</dt><dd>${esc(intake.concern || "—")}</dd></dl>
  ${r.criticalIssues.length ? `<h3>عارضه‌های بحرانی (فارغ از میانگین‌ها)</h3><ul>${r.criticalIssues.map(c => `<li>${esc(c.domainName)}: ${esc(c.text)} — ${esc(c.answer)}</li>`).join("")}</ul>` : ""}
  <h3>مشخصات سازمان</h3>
  <table class="rt"><tbody>${["industry", "businessType", "employees", "branches", "units", "productionType", "monthlyOrders", "software"].map(k => `<tr><th>${esc(bank.intake[k].label)}</th><td>${esc(optLabel(k, intake[k]))}</td></tr>`).join("")}</tbody></table>
</section>

<section class="pg">
  <h2>۲. شاخص‌ها و سطح بلوغ</h2>
  ${CH.reliability(r)}
  <table class="rt"><thead><tr><th>کد</th><th>شاخص</th><th>مقدار (۰ تا ۱۰۰)</th></tr></thead><tbody>${["OHI", "OMI", "DMI", "ENI", "ERI", "ARI", "LFI", "EGI"].map(k => idxRow(I[k])).join("")}<tr><td class="mono">DCI</td><td>شاخص اطمینان تشخیص</td><td>${fa(r.confidence.value)}</td></tr></tbody></table>
  <p class="note">شاخص‌ها مستقل محاسبه می‌شوند: سلامت سازمان به تناسب LignoX وابسته نیست و ضرورت ERP با آمادگی استقرار یکی نیست. «اطلاعات ناکافی» یعنی پاسخ معتبر کافی برای عدد وجود نداشت. ${I.ERI.blockers && I.ERI.blockers.length ? "موانع حیاتی آمادگی: " + I.ERI.blockers.map(esc).join(" ") : ""}</p>
  <h3>سطح بلوغ سازمانی</h3><div dir="ltr" class="ch sm" id="r-mat"></div>
  <p class="cap">سطح هدف: ${fa(r.target.level)} (امتیاز ${fa(r.target.score)}) ${r.target.source === "user" ? "— انتخاب پاسخ‌دهنده" : "— پیش‌فرض مدل"}</p>
</section>

<section class="pg">
  <h2>۳. تحلیل حوزه‌های ارزیابی‌شده</h2>
  ${r.radarGroups ? r.radarGroups.filter(group => CH.opts.radar(r, false, group)).map(group => `<h3>${esc(group.name)}</h3><div dir="ltr" class="ch" id="r-radar-${group.id}"></div>`).join("") : '<div dir="ltr" class="ch tall" id="r-radar"></div><p class="cap">نمودار راداری: وضعیت فعلی (آبی) در برابر هدف (طلایی).</p>'}
  ${CH.tables.domains(r)}
</section>

<section class="pg">
  <h2>۴. نقشه حرارتی و تحلیل شکاف</h2>
  <div dir="ltr" class="ch tall" id="r-heat"></div>
  <div dir="ltr" class="ch tall" id="r-gap"></div>
</section>

<section class="pg">
  <h2>۵. پارتو و ماتریس اثر و فوریت</h2>
  ${r.findings.length >= 2 ? `<div dir="ltr" class="ch" id="r-pareto"></div>` : `<p>عارضه کافی برای نمودار پارتو وجود ندارد.</p>`}
  ${r.findings.length ? `<div dir="ltr" class="ch" id="r-iu"></div><p class="cap">فوریت و اثر، برآورد مدل بر پایه شدت و بحرانی‌بودن پاسخ‌ها هستند؛ فراوانی و اثر مالی واقعی در ارزیابی تخصصی سنجیده می‌شود.</p>` : ""}
  ${CH.tables.findings(r)}
  <p class="note">ماتریس ریسک (احتمال × شدت) به داده‌های رخداد نیاز دارد و در نسخه Deep ارائه می‌شود؛ در این گزارش با داده فرضی ساخته نشده است.</p>
</section>

<section class="pg">
  <h2>۶. نقاط قوت، عارضه‌های اصلی و ریشه‌های احتمالی</h2>
  <h3>نقاط قوت</h3>${r.strengths.length ? `<ul>${r.strengths.map(s => `<li>${esc(s.name)} — ${fa(s.score)}</li>`).join("")}</ul>` : "<p>حوزه‌ای با امتیاز ۷۰ یا بیشتر و بدون پاسخ بحرانی دیده نشد.</p>"}
  <h3>عارضه‌های اصلی</h3>
  ${r.findings.map(f => `<div class="find"><b class="t"><span class="sev">${fa(f.severity)}</span>${esc(f.title)}</b> ${f.critical ? '<span class="badge">بحرانی</span>' : ""} <span class="badge">اطمینان: ${esc(f.confidenceLabel)}</span>
    <p>${esc(f.description)}</p>
    <div class="two"><div><b>شواهد</b><ul>${f.evidence.map(e => `<li>${esc(e.text)} — ${esc(e.answer)}</li>`).join("")}</ul>${f.missingInfo.length ? `<b>اطلاعات ناقص</b><ul>${f.missingInfo.map(m => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}</div>
    <div><b>ریشه‌های احتمالی (فرضیه)</b><ul>${f.hypotheses.map(h => `<li>${esc(h)}</li>`).join("")}</ul><b>اقدامات اعتبارسنجی</b><ul>${f.validation.map(v => `<li>${esc(v)}</li>`).join("")}</ul></div></div></div>`).join("") || "<p>عارضه‌ای با شدت قابل توجه دیده نشد.</p>"}
  <p class="note">ریشه‌ها فرضیه‌اند، نه علت قطعی؛ میان نشانه، علت احتمالی و شواهد تأییدشده تفاوت وجود دارد.</p>
</section>

<section class="pg">
  <h2>۷. فرصت‌های بهبود و اقدامات پیشنهادی</h2>
  <h3>اقدامات مدیریتی و ساختاری</h3>${byType(["management", "structure"])}
  <h3>اقدامات فرایندی</h3>${byType(["process"])}
  <h3>اقدامات آموزشی</h3>${byType(["training"])}
  <h3>اقدامات فناورانه (داده، زیرساخت، نرم‌افزار، اتوماسیون، AI)</h3>${byType(["data", "infrastructure", "software", "automation", "ai"])}
  ${Object.keys(r.solutionsDistribution).length ? `<div dir="ltr" class="ch sm" id="r-sol"></div><p class="cap">سهم انواع اقدام در پیشنهادها؛ نه درصد تضمینی حل مسئله.</p>` : ""}
</section>

<section class="pg">
  <h2>۸. تحلیل ضرورت و آمادگی ERP</h2>
  <p><b>نتیجه:</b> ${esc(r.erp.title)}</p>
  <h3>چرا؟</h3><ul>${r.erp.why.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
  ${r.erp.evidence.length ? `<h3>شواهد</h3><ul>${r.erp.evidence.map(w => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
  <div dir="ltr" class="ch sm" id="r-erp"></div>
  <h3>گزینه‌های جایگزین ERP</h3>${r.alternatives.length ? CH.tables.alternatives(r) : "<p>اطلاعات ناکافی.</p>"}
  <h3>برای تصمیم قطعی کم است</h3><ul>${r.erp.missing.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
  <p><b>اقدام بعدی:</b> ${esc(r.erp.next)}</p>
</section>

<section class="pg">
  <h2>۹. تحلیل تناسب LignoX و محدودیت‌ها</h2>
  <p><b>نتیجه:</b> ${esc(r.fit.title)}${r.fit.coverage != null ? ` — پوشش محاسبه‌شده ${fa(r.fit.coverage)}٪` : ""}</p>
  <ul>${r.fit.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>
  ${r.fit.needs.length && r.fit.code !== "INSUFFICIENT" ? `<div dir="ltr" class="ch" id="r-fit"></div>` : ""}
  ${CH.tables.fit(r)}
  <h3>محدودیت‌ها و پیش‌نیازهای قابلیت‌های مرتبط</h3>
  <table class="rt"><thead><tr><th>قابلیت</th><th>وضعیت</th><th>محدودیت</th><th>پیش‌نیاز</th></tr></thead><tbody>${[...new Map(r.fit.needs.flatMap(n => n.capabilities).map(c => [c.id, c])).values()].map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.statusLabel)}</td><td>${esc(c.limitations)}</td><td>${esc(c.prerequisites)}</td></tr>`).join("") || `<tr><td colspan="4">—</td></tr>`}</tbody></table>
  <p class="note">قابلیت‌های «برنامه‌ریزی‌شده»، «در حال توسعه»، «تأییدنشده» و «پشتیبانی نمی‌شود» به‌عنوان پوشش نیاز محاسبه نمی‌شوند. بررسی سایر تأمین‌کنندگان ERP و نرم‌افزارهای تخصصی توصیه می‌شود.</p>
</section>

<section class="pg">
  <h2>۱۰. خدمات مشاوره‌ای پیشنهادی</h2>
  ${r.consulting.length ? `<table class="rt"><thead><tr><th>خدمت</th><th>حوزه‌های مرتبط</th><th>محورهای کار</th></tr></thead><tbody>${r.consulting.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.domains.join("، "))}</td><td>${esc(c.items.join("، "))}</td></tr>`).join("")}</tbody></table>` : "<p>نیاز مشاوره‌ای مشخصی از این پاسخ‌ها استخراج نشد.</p>"}
  ${r.referrals.length ? `<h3>ارجاع به متخصص</h3><ul>${r.referrals.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
  <h2 style="margin-top:8mm">۱۱. نقشه راه تحول</h2>
  <table class="rt"><thead><tr><th>افق</th><th>اقدام</th><th>نوع</th><th>اولویت</th><th>مسئول پیشنهادی</th><th>KPI</th><th>پیش‌نیاز</th></tr></thead><tbody>
  ${r.roadmap.map(x => `<tr><td>${esc(x.horizon)}</td><td>${esc(x.title)}</td><td>${esc(x.stageLabel || T[x.type] || x.type)}</td><td class="mono">${x.priority}</td><td>${esc(x.owner)}</td><td>${esc(x.kpi)}</td><td>${esc(x.prerequisites || "—")}</td></tr>`).join("")}</tbody></table>
  <h3>گانت اقدامات (اقدامات ۳۰، ۹۰، ۱۸۰ و ۳۶۵ روزه)</h3>
  <table class="gantt"><thead><tr><th>اقدام</th>${hz.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>
  ${r.roadmap.slice(0, 16).map(x => `<tr><td>${esc(x.title)}</td>${hz.map((h, k) => `<td class="${k >= x.horizonIndex && k <= Math.min(4, x.horizonIndex + (x.type === "software" ? 2 : 1)) ? "on " + (x.priority === "P0" ? "p0" : "") : ""}"></td>`).join("")}</tr>`).join("")}</tbody></table>
  <p class="cap">طول بازه‌ها تقریبی است؛ هزینه و زمان دقیق نیازمند اطلاعات بیشتر است.</p>
</section>

<section class="pg">
  <h2>۱۲. KPIهای پیشنهادی</h2>
  ${kpis.length ? `<ul>${kpis.map(k => `<li>${esc(k)}</li>`).join("")}</ul>` : "<p>—</p>"}
  <h2 style="margin-top:8mm">۱۳. محدودیت‌ها و میزان اطمینان</h2>
  <p>اطمینان به این تحلیل: <b>${fa(r.confidence.value)} از ۱۰۰ (${esc(r.confidence.level)})</b> — کامل‌بودن پاسخ‌ها ${fa(r.confidence.completeness)}٪</p>
  <ul>${r.confidence.reasons.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
  ${r.confidence.contradictions.length ? `<h3>ناسازگاری‌های احتمالی</h3><ul>${r.confidence.contradictions.map(c => `<li>${esc(c.text)}</li>`).join("")}</ul>` : ""}
  <ul><li>این ارزیابی بر دیدگاه یک پاسخ‌دهنده تکیه دارد و با مستندات یا داده عملیاتی تأیید نشده است.</li>
  <li>وزن‌ها و آستانه‌ها شفاف و نسخه‌بندی‌شده‌اند اما هنوز کالیبره نشده‌اند (نسخه مدل ${esc(r.modelVersion)}).</li>
  <li>اعداد در حد برآورد اولیه‌اند؛ تفاوت‌های کوچک (مثلاً ۵ واحد) معنادار تلقی نشوند.</li>
  <li>Benchmark صنعتی ارائه نشده است، چون حجم نمونه معتبر هنوز وجود ندارد.</li></ul>
  <h2 style="margin-top:8mm">۱۴. اطلاعات تماس LignoX</h2>
  <div class="qr"><img src="/assets/v2/qr-lignox-360.svg" alt="QR — lignox.ir/360" width="90" height="90" /><div><p><b>LignoX</b> — هوشمندی سازمانی، فراتر از ERP</p><p>وب‌سایت: <span class="mono">lignox.ir</span> · تلفن: <span class="mono">${window.LIGNOX_CONTACT_TEL_FA || ""}</span></p><p class="cap">برای ارزیابی تخصصی (Deep) یا جلسه مشاوره، تماس بگیرید.</p></div></div>
</section>`;
    const draw = () => {
      const make = (id, o) => { const el = document.getElementById(id); if (!el) return; if (!o) { el.outerHTML = '<p class="cap">اطلاعات ناکافی برای این نمودار.</p>'; return; } const c = echarts.init(el, null, { renderer: "svg" }); o.toolbox = { show: false }; c.setOption(o); };
      make("r-mat", CH.opts.maturity(r)); make("r-radar", CH.opts.radar(r)); for (const group of r.radarGroups || []) make("r-radar-" + group.id, CH.opts.radar(r, false, group)); make("r-heat", CH.opts.heatmap(r)); make("r-gap", CH.opts.gap(r));
      make("r-pareto", CH.opts.pareto(r)); make("r-iu", CH.opts.impactUrgency(r)); make("r-sol", CH.opts.solutions(r, T)); make("r-erp", CH.opts.erpMatrix(r)); make("r-fit", CH.opts.fit(r));
      btn.disabled = false; btn.textContent = "دانلود PDF"; document.documentElement.dataset.ready = "1";
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(draw);
    btn.addEventListener("click", () => window.print());
  }
})();
