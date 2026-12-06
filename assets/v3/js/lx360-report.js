/* LignoX 360 v3 — dedicated A4 report (print → PDF). Rendered from the same engine result as the dashboard. */
(async function () {
  "use strict";
  const C = window.LXC, { fa, esc } = C;
  const root = document.getElementById("rp");
  const params = new URLSearchParams(location.search);
  let D, S;
  try { D = await C.loadData(); S = params.get("demo") ? await C.demoState() : C.loadState(); }
  catch (e) { root.innerHTML = `<div class="rp-empty"><b>بارگذاری داده‌ها انجام نشد</b><p>${esc(e.message)}</p></div>`; return; }
  if (!S || !Object.keys(S.answers || {}).length) { root.innerHTML = `<div class="rp-empty"><b>هنوز ارزیابی‌ای روی این دستگاه انجام نشده است.</b><p>ابتدا ارزیابی LignoX 360 را تکمیل کنید.</p><a class="btn btn-primary" href="${C.BASE}/360/">شروع ارزیابی</a> <a class="btn btn-ghost" href="?demo=1">نمونه گزارش نمایشی</a></div>`; return; }
  const R = C.compute(D, S), org = S.intake.org || "سازمان شما";
  const date = new Date(S.updatedAt || S.createdAt || Date.now()).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
  const it = D.bank.intake, lab = (k, v) => { const o = (it[k] && it[k].options || []).find(x => x[0] === v); return o ? o[1] : "—"; };
  const cl = C.classify(R);
  const kpiGrid = C.IDX_ORDER.map(([k, n]) => { const v = C.indexVal(R, k).value; return `<div class="rk"><small>${esc(n)}</small><b style="color:${C.color(v)}">${v == null ? "—" : fa(v)}</b><i><em style="width:${v || 0}%;background:${C.color(v)}"></em></i><span>${k === "OMI" ? "سطح " + fa(R.maturity.level) + " · " + esc(R.maturity.name) : k === "DCI" ? esc(R.confidence.level) : esc(C.bandLabel(v))}</span></div>`; }).join("");
  const horizon = h => R.roadmap.filter(r => C.horizonIdx(r) === h || (h === 1 && C.horizonIdx(r) === 0));
  const actCol = (h, t) => { const rows = horizon(h); return `<div class="ract"><h4>${t}</h4>${rows.length ? `<ul>${rows.slice(0, 6).map(r => `<li><b>${esc(r.title)}</b><small>${esc(r.owner)} · ${esc(r.priority)}</small></li>`).join("")}</ul>` : `<p class="muted">اقدام جدیدی پیشنهاد نشده؛ تثبیت و پایش اقدامات قبلی.</p>`}</div>`; };
  const kpis = [...new Set(R.findings.flatMap(f => f.kpis))].slice(0, 12);
  const notCovered = R.fit.needs.filter(n => n.coverage === 0);
  const limits = [...new Map(R.fit.needs.flatMap(n => (n.capabilities || []).filter(c => c.limitations).map(c => [c.name, c.limitations]))).entries()].slice(0, 4);
  const sec = [];
  const page = (title, en, body, cls) => { sec.push({ title, en, html: body, cls }); };

  page("خلاصه مدیریتی", "EXECUTIVE SUMMARY", `
    <div class="rkpis">${kpiGrid}</div>
    <div class="rverdict"><span class="kicker">ERP VERDICT</span><b>${esc(R.erp.title)}</b><p>${esc((R.erp.why || []).join(" "))}</p><p><b>گام بعدی:</b> ${esc(R.erp.next || "")}</p></div>
    <h3>جمع‌بندی</h3><ul class="rlist">${R.statements.map(s => `<li>${esc(s)}</li>`).join("")}</ul>
    <h3>پروفایل سازمان</h3><table class="rt"><tr><th>صنعت</th><td>${esc(lab("industry", S.intake.industry))}</td><th>کارکنان</th><td>${esc(lab("employees", S.intake.employees))}</td></tr><tr><th>نوع فعالیت</th><td>${esc(lab("productionType", S.intake.productionType))}</td><th>سیستم‌های فعلی</th><td>${esc(lab("software", S.intake.software))}</td></tr><tr><th>سمت پاسخ‌دهنده</th><td>${esc(lab("role", S.intake.role))}</td><th>دغدغه اصلی</th><td>${esc(S.intake.concern || "—")}</td></tr></table>`);
  page("وضعیت سلامت و بلوغ سازمان", "HEALTH & MATURITY", `
    <div class="rcols"><div class="rchart">${C.radar(R)}<p class="rcap">امتیاز ۰ تا ۱۰۰ هر حوزه؛ خط‌چین = سطح هدف (${fa(R.target.score)})</p></div>
    <div><h3>نقاط قوت</h3><ul class="rlist">${R.strengths.slice(0, 6).map(s => `<li>${esc(s.name)} — ${fa(s.score)}</li>`).join("") || "<li>حوزه قوی مشخصی دیده نشد.</li>"}</ul>
    <h3>پاسخ‌های بحرانی</h3><ul class="rlist">${R.criticalIssues.slice(0, 6).map(c => `<li>${esc(c.domainName)}: ${esc(c.text)} — <b>${esc(c.answer)}</b></li>`).join("") || "<li>موردی نیست.</li>"}</ul>
    <h3>بلوغ</h3><p>سطح ${fa(R.maturity.level)} از ۵ — «${esc(R.maturity.name)}»؛ سطح هدف اعلام‌شده: ${fa(R.target.level)}.</p></div></div>`);
  page("تحلیل حوزه‌های ارزیابی", "DOMAIN ANALYSIS", `<p class="rintro">امتیاز هر حوزه در چهار بُعد چرخه مدیریت. «—» یعنی داده کافی برای آن بُعد وجود ندارد.</p>${C.heatmap(R)}`);
  page("تحلیل شکاف و تمرکز عارضه‌ها", "GAP · PARETO", `<div class="rchart">${C.gap(R)}<p class="rcap">نوار = امتیاز فعلی؛ خط عمودی = سطح هدف. بیشترین شکاف در بالا.</p></div>${C.pareto(R) ? `<div class="rchart">${C.pareto(R)}<p class="rcap">ستون = شدت عارضه (۰ تا ۱۰۰)؛ خط = درصد تجمعی شدت.</p></div>` : ""}`);
  page("عارضه‌های اصلی و ریشه‌های احتمالی", "FINDINGS & ROOT CAUSES", `<p class="rintro">ریشه‌ها فرضیه‌اند، نه علت قطعی؛ پیش از اقدام با داده و گفت‌وگو اعتبارسنجی شوند.</p>
    <div class="rfind">${R.findings.slice(0, 5).map((f, i) => `<div><h4><span>${fa(i + 1)}</span>${esc(f.title)} <em>${f.critical ? "حیاتی" : "مهم"} · شدت ${fa(f.severity)}</em></h4><p>${esc(f.description)}</p><p><b>ریشه‌های احتمالی:</b> ${esc(f.hypotheses.slice(0, 3).join("؛ "))}</p><p><b>اعتبارسنجی:</b> ${esc((f.validation || []).slice(0, 2).join("؛ "))}</p></div>`).join("") || "<p>عارضه حیاتی شناسایی نشد.</p>"}</div>
    <table class="rt mt"><tr><th>مدیریتی</th><td>${esc(cl.management.join("، ") || "—")}</td></tr><tr><th>فرایندی</th><td>${esc(cl.process.join("، ") || "—")}</td></tr><tr><th>فناورانه</th><td>${esc(cl.technology.join("، ") || "—")}</td></tr></table>`);
  page("اولویت اقدامات", "PRIORITIES", `<div class="rcols"><div class="rchart sq">${C.impactMatrix(R) || ""}<p class="rcap">محور افقی فوریت، محور عمودی اثر (۰ تا ۱۰۰). شماره‌ها مطابق صفحه عارضه‌ها.</p></div>
    <div><table class="rt"><tr><th>اولویت</th><th>اقدام</th><th>افق</th></tr>${R.roadmap.filter(r => r.priority === "P0" || r.priority === "P1").slice(0, 9).map(r => `<tr><td><b>${esc(r.priority)}</b></td><td>${esc(r.title)}</td><td>${esc(r.horizon)}</td></tr>`).join("")}</table></div></div>`);
  page("تحلیل ضرورت و آمادگی ERP", "ERP NECESSITY · READINESS", `<div class="rcols"><div class="rchart sq">${C.erpMatrix(R)}<p class="rcap">ضرورت ${fa(R.erp.necessity)} · آمادگی ${fa(R.erp.readiness)} (شاخص ۰ تا ۱۰۰)</p></div>
    <div><div class="rverdict small"><b>${esc(R.erp.title)}</b><p>${esc((R.erp.why || []).join(" "))}</p></div><h3>شواهد</h3><ul class="rlist">${(R.erp.evidence || []).slice(0, 3).map(e => `<li>${esc(e)}</li>`).join("")}</ul>
    ${(R.erp.missing || []).length ? `<h3>اطلاعات لازم برای تصمیم نهایی</h3><ul class="rlist">${R.erp.missing.map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}</div></div>
    <h3>گزینه‌های جایگزین</h3>${C.bars(R.alternatives.map(a => ({ label: a.name, sub: a.reason, value: a.value, badge: a.suitability })))}`);
  page("تناسب LignoX و محدودیت‌ها", "LIGNOX FIT", R.fit.notApplicable ? `<p>${esc(R.fit.title)}</p>` : `<p class="rintro">${esc(R.fit.title)} — پوشش وزنی نیازها ${fa(R.fit.coverage)}٪. این بخش ممکن است نشان دهد LignoX گزینه مناسب شما نیست.</p>
    ${C.bars(R.fit.needs.map(n => ({ label: n.name, sub: n.critical ? "نیاز حیاتی" : "", value: n.coverage * 100, c: n.coverage ? "#2E8B62" : "#B4442E", badge: n.statusLabel })))}
    <h3>نیازهای خارج از پوشش</h3><p>${esc(notCovered.map(n => n.name).join("، ") || "موردی نیست.")} ${R.fit.recommendOthers ? "برای این نیازها راهکار دیگری بررسی شود." : ""}</p>
    <h3>محدودیت‌های محصول</h3><ul class="rlist">${limits.map(([n, l]) => `<li><b>${esc(n)}:</b> ${esc(l)}</li>`).join("")}${(R.fit.notes || []).slice(0, 2).map(n => `<li>${esc(n)}</li>`).join("")}</ul>`);
  page("فرصت‌های مشاوره", "CONSULTING OPPORTUNITIES", `${C.bars(R.consulting.map(c => ({ label: c.name, sub: c.domains.join("، "), value: c.intensity }))) || "<p>فرصت مشاوره مشخصی شناسایی نشد.</p>"}
    <table class="rt mt"><tr><th>خدمت</th><th>محتوای پیشنهادی</th></tr>${R.consulting.map(c => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.items.join("، "))}</td></tr>`).join("")}</table>`);
  page("نقشه راه تحول", "TRANSFORMATION ROADMAP", `<div class="rchart">${C.gantt(R, 14) || ""}<p class="rcap">افق زمانی به روز؛ رنگ = اولویت (P0 قرمز، P1 زرد، P2 آبی).</p></div>
    <div class="racts">${actCol(1, "۳۰ روز")}${actCol(2, "۹۰ روز")}${actCol(3, "۱۸۰ روز")}${actCol(4, "۳۶۵ روز")}</div>`);
  page("KPIها، محدودیت‌ها و تماس", "KPIs · LIMITATIONS · CONTACT", `<h3>KPIهای پیشنهادی</h3><div class="rtags">${kpis.map(k => `<span>${esc(k)}</span>`).join("")}</div>
    <h3>محدودیت‌های ارزیابی</h3><ul class="rlist"><li>ارزیابی اولیه (Scan)، تک‌نفره و مبتنی بر دیدگاه پاسخ‌دهنده است.</li><li>مدل امتیازدهی پیشنهادی و نیازمند اعتبارسنجی و کالیبراسیون است (نسخه مدل ${esc(R.modelVersion)}، بانک سؤالات ${esc(R.bankVersion)}).</li><li>میزان اطمینان: ${fa(R.confidence.value)} از ۱۰۰ — ${esc(R.confidence.reasons.join("؛ "))}.</li><li>ریشه‌ها فرضیه‌اند؛ تحلیل‌های وابسته به داده تاریخی یا چند پاسخ‌دهنده در این سطح ارائه نمی‌شوند.</li><li>نتیجه الزاماً به پیشنهاد LignoX منتهی نمی‌شود.</li></ul>
    <div class="rcontact"><img src="${C.BASE}/assets/v3/img/logo-dark.webp" alt="LignoX"/><div><b>بررسی تخصصی و جلسه مشاوره</b><p>برای اعتبارسنجی یافته‌ها و تهیه نقشه راه دقیق:</p><p class="ltr">+98 937 919 6117 · mjhasani12@gmail.com · lignox.ir/consulting</p></div></div>`);

  const N = sec.length + 2;
  const hdr = n => `<header class="rph"><img src="${C.BASE}/assets/v3/img/logo-dark.webp" alt="LignoX"/><span>گزارش عارضه‌یابی LignoX 360 · ${esc(org)}</span><span class="mono">${esc(S.assessmentId)}</span></header>`;
  const ftr = n => `<footer class="rpf"><span>محرمانه — فقط برای استفاده داخلی ${esc(org)}</span><span>صفحه ${fa(n)} از ${fa(N)}</span></footer>`;
  const cover = `<section class="rpage cover"><div class="cv-top"><img src="${C.BASE}/assets/v3/img/logo-light.webp" alt="LignoX"/><span class="cv-conf">محرمانه</span></div>
    <div class="cv-mid"><span class="kicker">LIGNOX 360 · ENTERPRISE DIAGNOSTIC REPORT</span><h1>گزارش عارضه‌یابی سازمانی</h1><p class="cv-org">${esc(org)}</p>${S.demo ? '<p class="cv-demo">نمونه نمایشی — داده ساختگی</p>' : ""}</div>
    <dl class="cv-meta"><div><dt>تاریخ</dt><dd>${esc(date)}</dd></div><div><dt>شناسه گزارش</dt><dd class="mono">${esc(S.assessmentId)}</dd></div><div><dt>سطح ارزیابی</dt><dd>ارزیابی اولیه (Scan)</dd></div><div><dt>نسخه مدل</dt><dd class="mono">${esc(R.modelId)} v${esc(R.modelVersion)}</dd></div></dl>
    <p class="cv-note">${esc(R.label)}</p></section>`;
  const toc = `<section class="rpage">${hdr(2)}<div class="rpb"><span class="kicker">CONTENTS</span><h2>فهرست مطالب</h2><ol class="rtoc">${sec.map((s, i) => `<li><span>${esc(s.title)}<small>${s.en}</small></span><i></i><b>${fa(i + 3)}</b></li>`).join("")}</ol>
    <div class="rnote">این گزارش از پاسخ‌های ثبت‌شده در LignoX 360 و با موتور قواعد قطعی (بدون مدل زبانی) تولید شده است. اعداد و نمودارها مستقیماً از همان محاسبات داشبورد نتایج می‌آیند.</div></div>${ftr(2)}</section>`;
  root.innerHTML = cover + toc + sec.map((s, i) => `<section class="rpage">${hdr(i + 3)}<div class="rpb"><span class="kicker">${String(i + 1).padStart(2, "0")} · ${s.en}</span><h2>${esc(s.title)}</h2>${s.html}</div>${ftr(i + 3)}</section>`).join("");
  document.title = `LignoX 360 — ${org} — ${S.assessmentId}`;
  document.getElementById("rp-print").onclick = () => window.print();
  if (params.get("print")) setTimeout(() => window.print(), 600);
})();
