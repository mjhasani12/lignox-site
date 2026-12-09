/* LignoX 360 Deep — report view (HTML + derived practical fields). No DOM writes; returns HTML.
 * Derived fields (owner role, timeframe, first step, impact, effort, KPI direction) are deterministic
 * suggestions from the proposed model, not measurements. No percentages or confidence figures are shown.
 * Browser: window.LX360DeepReport
 */
(function (root) {
  "use strict";
  const FA = "۰۱۲۳۴۵۶۷۸۹", fa = n => String(n).replace(/\d/g, d => FA[d]);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const INS = "داده کافی نیست";

  const OWNER = { strategy: "مدیرعامل", leadership: "مدیرعامل", structure: "مدیرعامل و منابع انسانی", culture: "مدیرعامل", hr: "مدیر منابع انسانی",
    finance: "مدیر مالی", sales: "مدیر فروش", marketing: "مسئول بازاریابی", customer: "مسئول خدمات مشتری", production: "مدیر تولید",
    quality: "مسئول کیفیت", inventory: "مسئول انبار", procurement: "مسئول خرید", maintenance: "مسئول نگهداری و تعمیرات",
    rnd: "مدیر فنی / مهندسی محصول", bpm: "مسئول بهبود فرایند", it: "مسئول فناوری اطلاعات", data: "مسئول داده و گزارش",
    ai: "مسئول فناوری اطلاعات با تأیید مدیرعامل", risk: "مدیرعامل و مدیر مالی" };
  const EFFORT = { training: 1.3, process: 2, management: 2, data: 2.2, structure: 3.2, software: 3.8, infrastructure: 4, automation: 4.2, ai: 4.5 };
  const FIRST = {
    process: "ترسیم وضع موجود این فرایند در یک جلسه کوتاه با مجریان و تعیین مالک فرایند",
    training: "شناسایی افراد کلیدی و برگزاری نخستین جلسه آموزش کوتاه با چک‌لیست",
    management: "تعیین مسئول، هدف کمّی و یک جلسه بازبینی ماهانه در تقویم مدیریت",
    data: "تعریف یک فرم یا جدول ثبت واحد و شروع ثبت روزانه از همین هفته",
    structure: "نوشتن شرح وظایف و جدول مسئولیت (RACI) برای واحد درگیر",
    software: "فهرست نیازمندی‌ها و فرایندهای فعلی، پیش از انتخاب یا پیکربندی نرم‌افزار",
    infrastructure: "بررسی وضع موجود تجهیزات و شبکه با یک کارشناس و برآورد هزینه",
    automation: "انتخاب یک کار تکراری پرحجم و ثبت گام‌های آن برای اجرای آزمایشی",
    ai: "تعریف یک کاربرد محدود دستیار با معیار پذیرش و ناظر انسانی" };
  const DIMS = [["define", "تعریف و مستندسازی"], ["measure", "اندازه‌گیری"], ["execute", "اجرا و هماهنگی"], ["improve", "بهبود و یادگیری"]];
  const PHASES = [{ from: 1, to: 4 }, { from: 5, to: 8 }, { from: 9, to: 13 }];
  const QUAD = { quick: "برد سریع", major: "پروژه ساختاری", fill: "کار تکمیلی", later: "بازنگری یا تعویق" };

  function kpiDir(name) {
    if (/بهبودهای|شاخص‌های پایش|فرایندهای خودکار|جلسات|واحدهای دارای|داوطلبانه|آموزش|صرفه‌جویی|MTBF|مشتریان جدید|دارای|مستند|ضریب مصرف|به‌موقع/.test(name)) return "افزایش";
    if (/^(تعداد|زمان|هزینه|انحراف|MTTR|دوره وصول|ساعت اضافه|سهم بزرگ‌ترین)|ضایعات|دوباره‌کاری|برگشتی|خروج|توقف|خطا/.test(name)) return "کاهش";
    return "افزایش";
  }
  const lvTxt = v => (v >= 3.8 ? "زیاد" : v >= 2.5 ? "متوسط" : "کم");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /** Derived, practical layer over the engine result. */
  function derive(R, W) {
    const byId = {}; R.domains.forEach(d => { byId[d.id] = d; });
    const phaseOf = {};
    R.roadmap.forEach((p, i) => p.items.forEach(it => { if (it.kind === "quick" || it.kind === "structural") phaseOf[it.text] = i; }));
    const all = R.quickWins.map(r => Object.assign({ group: "quick" }, r)).concat(R.structural.map(r => Object.assign({ group: "structural" }, r)));
    const recs = all.map((r, i) => {
      const d = byId[r.domain], sc = d && d.score != null ? d.score : 50;
      const impact = clamp(1 + (100 - sc) / 25 + (r.source === "hypothesis" ? 0.5 : 0) + ((W[r.domain] || 1) > 1 ? 0.4 : 0), 1, 5);
      const effort = EFFORT[r.type] || 3;
      const quad = impact >= 3 ? (effort <= 2.6 ? "quick" : "major") : (effort <= 2.6 ? "fill" : "later");
      const ph = phaseOf[r.text];
      return Object.assign({}, r, { n: i + 1, owner: OWNER[r.domain] || "مدیرعامل", effort, impact, quad, quadName: QUAD[quad],
        phase: ph == null ? null : ph, timeframe: ph == null ? "پس از ۹۰ روز" : R.roadmap[ph].name.split(" — ")[0],
        firstStep: FIRST[r.type] || FIRST.process });
    });
    // priority = impact first, then lower effort, then engine order
    const ranked = recs.slice().sort((a, b) => (b.impact - a.impact) || (a.effort - b.effort) || (a.n - b.n));

    const shown = R.domains.filter(d => d.status !== "hidden"), enough = shown.filter(d => d.enough);
    const strengths = enough.slice().sort((a, b) => b.score - a.score).slice(0, 3);
    const weaknesses = enough.slice().sort((a, b) => a.score - b.score).slice(0, 3);
    const confirmed = R.blockers.filter(b => b.confirmed), pending = R.blockers.filter(b => !b.confirmed);

    // Gantt rows (weeks 1..13)
    const gantt = [];
    R.roadmap.forEach((p, pi) => {
      const P = PHASES[pi] || PHASES[2]; let q = 0;
      p.items.forEach(it => {
        if (it.kind === "info") return;
        let start = P.from, dur = P.to - P.from + 1;
        if (it.kind === "blocker") { dur = 2; }
        else if (it.kind === "quick") { start = P.from + (q % 2) * 2; dur = 2; q++; }
        else if (it.kind === "kpi") { start = P.from; dur = P.to - P.from + 1; }
        gantt.push({ text: it.text, kind: it.kind, domainName: it.domainName || "", start, end: Math.min(13, start + dur - 1), phase: pi });
      });
    });

    const kpis = R.kpis.map(k => { const d = byId[k.domain];
      return Object.assign({}, k, { signal: d && d.enough ? d.scoreText + " · " + d.maturity.label : INS, dir: kpiDir(k.name), owner: OWNER[k.domain] || "مدیرعامل" }); });

    const maturityDist = R.maturityLevels.map(l => ({ level: l.level, name: l.name, count: enough.filter(d => d.maturity.level === l.level).length,
      domains: enough.filter(d => d.maturity.level === l.level).map(d => d.name) }));
    const insufficient = shown.filter(d => !d.enough);
    return { byId, recs, ranked, shown, enough, strengths, weaknesses, confirmed, pending, gantt, kpis, maturityDist, insufficient, DIMS, OWNER };
  }

  /* ---------- HTML helpers ---------- */
  const lvlN = d => (d && d.maturity ? d.maturity.level : 0);
  const fig = (id, title, sub, alt, table, h, cls) => `<figure class="dr-fig${cls ? " " + cls : ""}" aria-labelledby="${id}-t">
      <figcaption><b id="${id}-t">${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</figcaption>
      <div class="dr-chart" data-chart="${id}" role="img" aria-label="${esc(title + (alt ? " — " + alt : ""))}" style="--h:${h}px"></div>
      <details class="dr-alt"><summary>نمایش داده‌ها به‌صورت جدول</summary><div class="dr-tw">${table}</div></details></figure>`;
  const tbl = (head, rows) => `<table class="dr-table"><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table>`;
  const scoreCell = d => d.enough ? fa(d.score) : `<span class="dr-na">${INS}</span>`;

  function render(R, ctx) {
    const W = ctx.weights || {}, D = derive(R, W), demo = !!ctx.demo;
    const tgt = R.target;
    const sec = (id, k, title, body, note) => `<section class="dr-sec" id="${id}" aria-labelledby="${id}-h"><header class="dr-sh"><span class="dr-k">${k}</span><h3 id="${id}-h">${esc(title)}</h3>${note ? `<p>${esc(note)}</p>` : ""}</header>${body}</section>`;

    /* 1. summary */
    const ov = R.overall, lvl = ov.maturity;
    const li = (arr, fn, empty) => arr.length ? `<ol>${arr.map(fn).join("")}</ol>` : `<p class="dr-muted">${esc(empty)}</p>`;
    const summary = `<section class="dr-exec" aria-labelledby="exec-h">
      <div class="dr-exec-top">
        <div class="dr-score"><span class="dr-lab">امتیاز کلی</span>
          ${ov.score == null ? `<b class="dr-big dr-big-na">${INS}</b><small>${esc(ov.reason)}</small>` : `<b class="dr-big">${fa(ov.score)}<i> از ۱۰۰</i></b><small>${esc(lvl.label)}</small>`}</div>
        <dl class="dr-facts">
          <div><dt>پاسخ معتبر</dt><dd>${esc(R.completeness.valid != null ? fa(R.completeness.valid) + " از " + fa(R.completeness.total) + " پاسخ" : "")}</dd></div>
          <div><dt>پاسخ «نمی‌دانم»</dt><dd>${fa(R.completeness.dontKnow)}</dd></div>
          <div><dt>حوزه با داده کافی</dt><dd>${fa(D.enough.length)} از ${fa(D.shown.length)}</dd></div>
          <div><dt>موانع بحرانی</dt><dd>${fa(D.confirmed.length)}${D.pending.length ? ` <small>+ ${fa(D.pending.length)} نیازمند داده بیشتر</small>` : ""}</dd></div>
          ${tgt ? `<div><dt>هدف ۱۲ ماهه</dt><dd>سطح ${fa(tgt.level)} <small>${esc(tgt.name)}</small></dd></div>` : ""}
        </dl>
      </div>
      <h2 class="dr-vh" id="exec-h">خلاصه مدیریتی</h2>
      <div class="dr-exec-cols">
        <div><h4>سه نقطه قوت</h4>${li(D.strengths, d => `<li><span>${esc(d.name)}</span><b>${fa(d.score)}</b></li>`, "حوزه‌ای با داده کافی نیست.")}</div>
        <div><h4>سه نقطه ضعف</h4>${li(D.weaknesses, d => `<li><span>${esc(d.name)}</span><b>${fa(d.score)}</b></li>`, "حوزه‌ای با داده کافی نیست.")}</div>
        <div><h4>سه اقدام نخست</h4>${li(D.ranked.slice(0, 3), r => `<li><span>${esc(r.text)}</span><small>${esc(r.owner)} · ${esc(r.timeframe)}</small></li>`, "اقدام اولویت‌داری از پاسخ‌ها استخراج نشد.")}</div>
      </div></section>`;

    /* 2. charts */
    const dom = D.shown;
    const sorted = dom.slice().sort((a, b) => (b.enough - a.enough) || ((a.score == null ? 0 : a.score) - (b.score == null ? 0 : b.score)));
    const gapTxt = d => !d.enough ? INS : tgt ? (d.score >= tgt.score ? "به هدف رسیده" : "فاصله " + fa(tgt.score - d.score)) : "—";
    const charts = [];
    charts.push(`<div class="dr-pair">` +
      fig("gauge", "امتیاز کلی سازمان", "۰ تا ۱۰۰، با نوارهای پنج سطح بلوغ", ov.score == null ? INS : fa(ov.score) + " از ۱۰۰",
        tbl(["شاخص", "مقدار"], [["امتیاز کلی", ov.score == null ? INS : fa(ov.score) + " از ۱۰۰"], ["سطح بلوغ", lvl ? esc(lvl.label) : INS]]), 260) +
      fig("maturity", "توزیع حوزه‌ها در سطوح بلوغ", "تعداد حوزه در هر سطح", "",
        tbl(["سطح", "تعداد حوزه", "حوزه‌ها"], D.maturityDist.map(m => ["سطح " + fa(m.level) + " — " + esc(m.name), fa(m.count), esc(m.domains.join("، ") || "—")]).concat(D.insufficient.length ? [[INS, fa(D.insufficient.length), esc(D.insufficient.map(d => d.name).join("، "))]] : [])), 260) + `</div>`);
    charts.push(fig("radar", "نیم‌رخ ۲۰ حوزه سازمانی", tgt ? "وضعیت فعلی در برابر هدف «" + tgt.label + "»" : "وضعیت فعلی؛ هدف در اطلاعات پایه انتخاب نشده است", "",
      tbl(["حوزه", "امتیاز", "هدف"], dom.map(d => [esc(d.name), scoreCell(d), tgt ? fa(tgt.score) : "—"])), 460));
    charts.push(fig("bars", "امتیاز حوزه‌ها از ضعیف به قوی", tgt ? "خط‌چین: هدف " + fa(tgt.score) + " · بخش هاشورخورده: فاصله تا هدف" : "۰ تا ۱۰۰", "",
      tbl(["حوزه", "امتیاز", "سطح", "فاصله تا هدف"], sorted.map(d => [esc(d.name), scoreCell(d), d.maturity ? esc(d.maturity.label) : "—", gapTxt(d)])), 30 + sorted.length * 28));
    charts.push(fig("heatmap", "نقشه حرارتی حوزه × بُعد", "میانگین امتیاز پرسش‌های هر بُعد؛ خاکستری: داده کافی نیست", "",
      tbl(["حوزه"].concat(D.DIMS.map(x => x[1])), dom.map(d => [esc(d.name)].concat(D.DIMS.map(([k]) => d.dims[k] == null ? `<span class="dr-na">—</span>` : fa(d.dims[k]))))), 70 + dom.length * 26));
    charts.push(fig("complete", "کامل بودن داده در هر حوزه", "تعداد پاسخ معتبر، «نمی‌دانم» و بی‌پاسخ", "",
      tbl(["حوزه", "معتبر", "نمی‌دانم", "بی‌پاسخ", "موضوعیت ندارد"], dom.map(d => [esc(d.name), fa(d.answered), fa(d.dontKnow), fa(d.unansweredCount), fa(d.notApplicable)])), 60 + dom.length * 24));
    charts.push(fig("matrix", "ماتریس اولویت توصیه‌ها", "اثر در برابر تلاش؛ شماره‌ها با فهرست اقدامات یکی است", "",
      tbl(["#", "اقدام", "ربع", "اثر", "تلاش"], D.recs.map(r => [fa(r.n), esc(r.text), esc(r.quadName), lvTxt(r.impact), lvTxt(r.effort)])), 420));
    charts.push(fig("graph", "وابستگی میان حوزه‌ها", "۱۶ پیوند مدل؛ خط ضخیم: هر دو حوزه ضعیف · خط‌چین: داده کافی نیست", "",
      tbl(["از", "به", "وضعیت", "توضیح"], R.linkMap.map(l => [esc(l.fromName), esc(l.toName), l.status === "weak" ? "هر دو ضعیف" : l.status === "ok" ? "بدون ضعف هم‌زمان" : INS, esc(l.text)])), 480));
    const ganttH = 70 + Math.max(4, D.gantt.length) * 30;
    const chartsHtml = sec("charts", "۲", "نمای کلی در نمودار", charts.join(""), "همه نمودارها فقط از پاسخ‌های همین ارزیابی ساخته شده‌اند. حوزه بدون داده کافی هرگز صفر نمایش داده نمی‌شود.");

    /* blockers */
    const blk = R.blockers.length ? `<ul class="dr-blk">${R.blockers.map(b => `<li class="${b.confirmed ? "c" : "p"}">
        <span class="dr-sev" aria-label="شدت: ${b.confirmed ? b.severityText : "نامشخص"}">${b.confirmed ? `<i class="s${b.severity}"></i><i class="s${b.severity}"></i>${b.severity === 3 ? `<i class="s3"></i>` : `<i></i>`}` : `<i></i><i></i><i></i>`}</span>
        <div><p>${esc(b.text)}</p><small>${esc(b.domainName)} · پرسش <bdi dir="ltr">${esc(b.question)}</bdi> · <b>${b.confirmed ? esc(b.severityText) : "نیازمند داده بیشتر"}</b></small></div></li>`).join("")}</ul>`
      : `<p class="dr-muted">در پاسخ‌ها مانع بحرانی دیده نشد.</p>`;
    const blockersHtml = sec("blockers", "۳", "موانع بحرانی", blk, "مانعی که حوزه‌اش داده کافی ندارد «نیازمند داده بیشتر» است و تأییدشده به حساب نمی‌آید.");

    /* roadmap */
    const roadHtml = sec("roadmap", "۴", "نقشه راه ۹۰ روزه", fig("gantt", "زمان‌بندی اقدامات در ۱۳ هفته", "سه مرحله: تثبیت پایه، استانداردسازی، اندازه‌گیری", "",
      tbl(["اقدام", "نوع", "هفته شروع", "هفته پایان"], D.gantt.map(g => [esc(g.text), { blocker: "رفع مانع", quick: "اقدام سریع", structural: "اقدام ساختاری", kpi: "پایش شاخص" }[g.kind], fa(g.start), fa(g.end)])), ganttH, "dr-wide") +
      `<div class="dr-phases">${R.roadmap.map(p => `<div><h4>${esc(p.name)}</h4><ul>${p.items.map(i => `<li class="k-${i.kind}">${esc(i.text)}</li>`).join("")}</ul></div>`).join("")}</div>`);

    /* actions */
    const actLi = r => `<li><div class="dr-act-h"><span class="dr-n">${fa(r.n)}</span><p>${esc(r.text)}</p></div>
        <dl><div><dt>مسئول</dt><dd>${esc(r.owner)}</dd></div><div><dt>بازه</dt><dd>${esc(r.timeframe)}</dd></div><div><dt>نوع</dt><dd>${esc(r.typeName)} · ${esc(r.quadName)}</dd></div><div class="w"><dt>گام اول</dt><dd>${esc(r.firstStep)}</dd></div></dl>
        <small>${esc(r.domainName)}</small></li>`;
    const TOPN = 8, more = D.ranked.slice(TOPN);
    const act = D.ranked.length ? `<ol class="dr-acts">${D.ranked.slice(0, TOPN).map(actLi).join("")}</ol>` +
      (more.length ? `<details class="dr-more"><summary>${fa(more.length)} اقدام دیگر</summary><ol class="dr-acts">${more.map(actLi).join("")}</ol></details>` : "")
      : `<p class="dr-muted">اقدام اولویت‌داری از پاسخ‌ها استخراج نشد.</p>`;
    const actHtml = sec("actions", "۵", "اقدامات پیشنهادی به ترتیب اولویت", act, "ترتیب بر اساس اثر برآوردی و سپس تلاش کمتر. مسئول و گام اول پیشنهاد مدل‌اند و باید در جلسه مدیریت نهایی شوند.");

    /* KPI */
    const kpiHtml = sec("kpis", "۶", "شاخص‌های پایش", D.kpis.length ? `<div class="dr-tw">${tbl(["شاخص پیشنهادی", "وضعیت فعلی حوزه", "جهت مطلوب", "مسئول"],
      D.kpis.map(k => [esc(k.name) + `<small class="dr-sub">${esc(k.domainName)}</small>`, k.signal === INS ? `<span class="dr-na">${INS}</span>` : esc(k.signal), `<span class="dr-dir ${k.dir === "کاهش" ? "dn" : "up"}">${k.dir === "کاهش" ? "↓" : "↑"} ${k.dir}</span>`, esc(k.owner)]))}</div>`
      : `<p class="dr-muted">شاخص پیشنهادی جدیدی استخراج نشد.</p>`, "مقدار پایه هر شاخص در ماه اول ثبت و ماهانه پایش شود.");

    /* domains */
    const recsBy = {}; D.recs.forEach(r => { (recsBy[r.domain] = recsBy[r.domain] || []).push(r); });
    const hypBy = {}; R.hypotheses.forEach(h => { (hypBy[h.domain] = hypBy[h.domain] || []).push(h); });
    const kpiBy = {}; D.kpis.forEach(k => { (kpiBy[k.domain] = kpiBy[k.domain] || []).push(k); });
    const mini = d => `<div class="dr-mini" role="img" aria-label="${esc("پاسخ‌های " + d.name + ": " + d.countText)}">${d.questions.map(q => {
      const t = q.state === "valid" ? fa(q.score) : q.state === "dk" ? "نمی‌دانم" : q.state === "na" ? "موضوعیت ندارد" : "بی‌پاسخ";
      return `<span class="q-${q.state}" title="${esc(q.id + " — " + t)}"><i style="height:${q.state === "valid" ? Math.max(4, q.score) : 100}%"></i></span>`; }).join("")}</div>`;
    const domHtml = sec("domains", "۷", "جزئیات حوزه‌ها", `<div class="dr-doms">${dom.map(d => {
      const H = hypBy[d.id] || [], Rr = recsBy[d.id] || [], K = kpiBy[d.id] || [];
      return `<details class="dr-dom"><summary><span class="dr-dn">${esc(d.name)}</span><span class="dr-ds">${d.enough ? fa(d.score) : `<span class="dr-na">${INS}</span>`}</span><span class="dr-dl">${d.maturity ? "سطح " + fa(d.maturity.level) : ""}</span></summary>
        <div class="dr-dom-b">
          <p class="dr-muted">${esc(d.maturity ? d.maturity.label : INS)} · ${esc(d.countText)}${d.dontKnow ? " · " + fa(d.dontKnow) + " «نمی‌دانم»" : ""}</p>
          ${mini(d)}
          <p class="dr-legend"><span class="q-valid"></span>پاسخ معتبر (ارتفاع = امتیاز) <span class="q-dk"></span>نمی‌دانم <span class="q-unanswered"></span>بی‌پاسخ</p>
          ${H.length ? `<h5>فرضیه‌های ریشه‌ای</h5><ul>${H.map(h => `<li><b>${esc(h.hypothesis)}</b><small>${esc(h.strength)} · ${esc(h.evidenceText)}${h.evidence.length ? " · شواهد: " + h.evidence.map(e => `<bdi dir="ltr">${esc(e.id)}</bdi>`).join("، ") : ""}</small></li>`).join("")}</ul>` : ""}
          ${Rr.length ? `<h5>توصیه‌ها</h5><ul>${Rr.map(r => `<li>${esc(r.text)}<small>${esc(r.owner)} · ${esc(r.timeframe)} · گام اول: ${esc(r.firstStep)}</small></li>`).join("")}</ul>` : ""}
          ${K.length ? `<h5>شاخص‌ها</h5><ul>${K.map(k => `<li>${esc(k.name)} <small>${k.dir === "کاهش" ? "↓" : "↑"} ${esc(k.dir)}</small></li>`).join("")}</ul>` : ""}
          ${!H.length && !Rr.length ? `<p class="dr-muted">${d.enough ? "برای این حوزه فرضیه یا توصیه اولویت‌داری استخراج نشد." : "برای تحلیل این حوزه دست‌کم " + fa(R.domainMinValid) + " پاسخ معتبر لازم است."}</p>` : ""}
        </div></details>`; }).join("")}</div>`);

    const hidden = R.domains.filter(d => d.status === "hidden").map(d => d.name);
    const notes = sec("notes", "۸", "یادداشت‌ها و محدودیت‌ها", `<p>${esc(R.aiAdvice.text)}</p>
      <ul class="dr-flags"><li>${esc(R.statements.qc)}</li><li>${esc(R.statements.aeis)}</li><li>AI: فقط دستیار، با تأیید انسانی</li></ul>
      <p class="dr-muted">${esc(R.statements.ai)} حوزه‌ای که کمتر از ${fa(R.domainMinValid)} پاسخ معتبر دارد «${INS}» نشان داده می‌شود؛ امتیاز کلی فقط با دست‌کم ${fa(R.overallMinDomains)} حوزه دارای داده کافی محاسبه می‌شود. «نمی‌دانم» صفر حساب نمی‌شود.${hidden.length ? " برای نوع کسب‌وکار شما پرسیده نشد: " + esc(hidden.join("، ")) + "." : ""}</p>
      <p class="dr-warn">این گزارش بر پایه دیدگاه پاسخ‌دهنده و یک <b>مدل پیشنهادی نیازمند اعتبارسنجی و کالیبراسیون</b> است و جایگزین ممیزی یا ارزیابی میدانی نیست.</p>`);

    const head = `<header class="dr-head">
        <p class="dp-kicker">گزارش LignoX 360 Deep · <bdi dir="ltr">${esc(R.model.id)} ${esc(R.model.version)}</bdi>${ctx.date ? " · " + esc(ctx.date) : ""}</p>
        ${ctx.activatedFor ? `<p class="dr-act-for">فعال‌شده برای <bdi dir="ltr">${esc(ctx.activatedFor)}</bdi></p>` : ctx.founder ? `<p class="dr-act-for">پیش‌نمایش بنیان‌گذار</p>` : ""}
        <h2 class="dr-title">نتیجه ارزیابی عمیق${ctx.orgName ? " — " + esc(ctx.orgName) : ""}</h2>
        ${demo ? `<p class="dr-demo" role="note"><b>داده نمایشی</b> — این گزارش از پاسخ‌های فرضی ساخته شده و درباره هیچ سازمان واقعی نیست.</p>` : ""}
        <p class="dr-model"><b>مدل پیشنهادی:</b> ${esc(R.model.validation)}</p>
        <div class="dp-actions dp-noprint"><button class="btn btn-primary" data-act="print">چاپ / ذخیره PDF</button><button class="btn btn-ghost dp-ghost" data-act="edit">ویرایش پاسخ‌ها</button><button class="btn btn-ghost dp-ghost" data-act="new">ارزیابی جدید</button></div>
        <nav class="dr-toc dp-noprint" aria-label="بخش‌های گزارش"><a href="#charts">نمودارها</a><a href="#blockers">موانع</a><a href="#roadmap">نقشه راه</a><a href="#actions">اقدامات</a><a href="#kpis">شاخص‌ها</a><a href="#domains">حوزه‌ها</a></nav>
      </header>`;
    return { html: `<article class="dr" lang="fa" dir="rtl">${head}${summary}${chartsHtml}${blockersHtml}${roadHtml}${actHtml}${kpiHtml}${domHtml}${notes}</article>`, derived: D };
  }

  root.LX360DeepReport = { render, derive, kpiDir };
})(typeof self !== "undefined" ? self : this);
