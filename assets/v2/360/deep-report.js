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

  /* ---------- per-domain practical analysis (deterministic, template-driven) ---------- */
  const fill = (str, o) => String(str || "").replace(/\{(\w+)\}/g, (m, k) => (o[k] == null ? "" : o[k]));
  function analyzeAll(R, D, ctx) {
    const TP = ctx.templates || { general: {}, domains: {} }, G = TP.general || {}, rules = ctx.rules || [];
    const L = Object.assign({ current: "وضعیت فعلی", cause: "ریشهٔ احتمالی", impact: "اثر بر کسب‌وکار", todo: "چه باید کرد", kpi: "شاخص پیگیری", example: "مثال کارگاهی" }, G.labels || {});
    const wk = x => fill(G.weeks || "هفته {from} تا {to}", { from: fa(x.from), to: fa(x.to) });
    const out = {};
    D.shown.forEach(d => {
      const T = (TP.domains || {})[d.id] || {}, owner = T.owner || OWNER[d.id] || "مدیرعامل";
      const o = { name: d.name, score: d.enough ? fa(d.score) : "", level: d.maturity ? d.maturity.label : INS, valid: fa(d.answered), total: fa(d.applicable), min: fa(R.domainMinValid), owner, dk: fa(d.dontKnow) };
      const mkSteps = arr => (arr || []).map(x => ({ text: fill(x.text, o), owner: fill(x.owner || owner, o), weeks: wk(x) }));
      const kpi = T.kpi ? { name: T.kpi.name, how: T.kpi.how } : null;
      if (!d.enough) {
        out[d.id] = { enough: false, labels: L, insufficient: fill(G.insufficient || "برای تحلیل این حوزه داده کافی نیست ({valid} از {total} پاسخ معتبر).", o),
          steps: [{ text: fill(G.insufficientStep || "پرسش‌های «نمی‌دانم» این حوزه را تکمیل کنید.", o), owner, weeks: wk({ from: 1, to: 2 }) }], kpi };
        return;
      }
      const valid = d.questions.filter(q => q.state === "valid");
      const weak = valid.filter(q => q.score <= 50).sort((a, b) => a.score - b.score).slice(0, 2);
      const strong = valid.filter(q => q.score >= 75).sort((a, b) => b.score - a.score).slice(0, 1);
      const qs = {}; d.questions.forEach(q => { if (q.state === "valid") qs[q.id] = q.score; });
      let causes = R.hypotheses.filter(h => h.domain === d.id).slice(0, 2).map(h => ({ text: h.hypothesis, note: h.strength + " · " + h.evidenceText }));
      if (!causes.length && d.score < 75) {
        const cand = rules.filter(r => r.domain === d.id).map(r => { const v = r.questions.map(id => qs[id]).filter(x => x !== undefined); return { r, n: v.length, avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 101 }; })
          .filter(x => x.n >= 1 && x.avg < 60).sort((a, b) => a.avg - b.avg);
        if (cand.length) causes = [{ lead: G.causeWeakSignal || "", text: cand[0].r.hypothesis, note: "" }];
      }
      const strongDom = d.score >= 75;
      out[d.id] = { enough: true, labels: L, current: fill(G.current || "امتیاز {name} {score} از ۱۰۰ است.", o), weak, strong,
        weakLead: G.weakLead || "ضعیف‌ترین رویه‌ها:", strongLead: G.strongLead || "رویه‌های قوت:", noWeak: G.noWeak || "رویه ضعیف مشخصی دیده نشد.",
        dkNote: d.dontKnow >= 2 ? fill(G.dkNote || "", o) : "", causes, causeNone: G.causeNone || "",
        impact: (T.impact || []).slice(0, strongDom ? 1 : 3), steps: mkSteps(strongDom && G.strongSteps ? G.strongSteps : (T.steps || []).slice(0, 5)), kpi, example: strongDom ? "" : (T.example || "") };
    });
    return out;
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
    D.sol = ctx.solution || null;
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
    const AN = analyzeAll(R, D, ctx);
    const steps = A => `<ol class="dr-steps">${A.steps.map(x => `<li><span>${esc(x.text)}</span><small>${esc(x.owner)} · ${esc(x.weeks)}</small></li>`).join("")}</ol>`;
    const anBody = (d, A) => {
      const L = A.labels;
      if (!A.enough) return `<div class="dr-an dr-an-na"><p class="dr-an-ins"><b>${esc(INS)}.</b> ${esc(A.insufficient)}</p>
        <div class="dr-an-c"><h5>${esc(L.todo)}</h5>${steps(A)}</div>${A.kpi ? `<p class="dr-an-k"><b>${esc(L.kpi)}:</b> ${esc(A.kpi.name)} — <span>${esc(A.kpi.how)}</span></p>` : ""}</div>`;
      return `<div class="dr-an">
        <div class="dr-an-c"><h5>${esc(L.current)}</h5><p>${esc(A.current)}</p>
          ${A.weak.length ? `<p class="dr-an-q"><b>${esc(A.weakLead)}</b> ${A.weak.map(q => `«${esc(q.text)}» <span class="dr-qs">امتیاز ${fa(q.score)}</span>`).join("؛ ")}</p>` : `<p class="dr-an-q">${esc(A.noWeak)}</p>`}
          ${A.strong.length ? `<p class="dr-an-q"><b>${esc(A.strongLead)}</b> ${A.strong.map(q => `«${esc(q.text)}» <span class="dr-qs">امتیاز ${fa(q.score)}</span>`).join("؛ ")}</p>` : ""}
          ${A.dkNote ? `<p class="dr-an-q dr-muted">${esc(A.dkNote)}</p>` : ""}
          <h5>${esc(L.cause)}</h5>${A.causes.length ? `<ul class="dr-an-l">${A.causes.map(c => `<li>${c.lead ? esc(c.lead) + " " : ""}<b>${esc(c.text)}</b>${c.note ? ` <small>${esc(c.note)}</small>` : ""}</li>`).join("")}</ul>` : `<p>${esc(A.causeNone)}</p>`}
          <h5>${esc(L.impact)}</h5><ul class="dr-an-l">${A.impact.map(i => `<li><b>${esc(i.area)}:</b> ${esc(i.text)}</li>`).join("")}</ul></div>
        <div class="dr-an-c"><h5>${esc(L.todo)}</h5>${steps(A)}
          ${A.kpi ? `<h5>${esc(L.kpi)}</h5><p class="dr-an-k"><b>${esc(A.kpi.name)}</b> — ${esc(A.kpi.how)}</p>` : ""}
          ${A.example ? `<p class="dr-an-ex"><b>${esc(L.example)}:</b> ${esc(A.example)}</p>` : ""}</div></div>`;
    };
    const domHtml = sec("domains", "۷", "تحلیل عملی حوزه‌ها", `<div class="dr-doms">${dom.map(d => {
      const A = AN[d.id];
      return `<details class="dr-dom"><summary><span class="dr-dn">${esc(d.name)}</span><span class="dr-ds">${d.enough ? fa(d.score) : `<span class="dr-na">${INS}</span>`}</span><span class="dr-dl">${d.maturity ? "سطح " + fa(d.maturity.level) : ""}</span></summary>
        <div class="dr-dom-b">
          <div class="dr-dom-meta"><p class="dr-muted">${esc(d.maturity ? d.maturity.label : INS)} · ${esc(d.countText)}${d.dontKnow ? " · " + fa(d.dontKnow) + " «نمی‌دانم»" : ""}</p>${mini(d)}</div>
          ${anBody(d, A)}
        </div></details>`; }).join("")}</div>`, "هر حوزه: آنچه پاسخ‌ها نشان می‌دهند، ریشهٔ احتمالی، اثر بر کسب‌وکار، گام‌های عملی با مسئول و هفته، و شاخص پیگیری. متن‌ها قاعده‌محورند (بدون مدل زبانی) و باید در جلسه مدیریت تأیید شوند.");

    const hidden = R.domains.filter(d => d.status === "hidden").map(d => d.name);
    const SX = root.LX360Solutions && ctx.solution ? root.LX360Solutions.renderDeep(ctx.solution, { names: Object.fromEntries(R.domains.map(d => [d.id, d.name])), k1: "۸", k2: "۹", k3: "۱۰", k4: "۱۱", k5: "۱۲" }) : { html: "", toc: [] };
    const notes = sec("notes", SX.html ? "۱۳" : "۸", "یادداشت‌ها و محدودیت‌ها", `<p>${esc(R.aiAdvice.text)}</p>
      <ul class="dr-flags"><li>${esc(R.statements.qc)}</li><li>${esc(R.statements.aeis)}</li><li>AI: فقط دستیار، با تأیید انسانی</li></ul>
      <p class="dr-muted">${esc(R.statements.ai)} حوزه‌ای که کمتر از ${fa(R.domainMinValid)} پاسخ معتبر دارد «${INS}» نشان داده می‌شود؛ امتیاز کلی فقط با دست‌کم ${fa(R.overallMinDomains)} حوزه دارای داده کافی محاسبه می‌شود. «نمی‌دانم» صفر حساب نمی‌شود.${hidden.length ? " برای نوع کسب‌وکار شما پرسیده نشد: " + esc(hidden.join("، ")) + "." : ""}</p>
      <p class="dr-warn">این گزارش بر پایه دیدگاه پاسخ‌دهنده است و جایگزین ممیزی یا ارزیابی میدانی نیست.</p>`);

    const head = `<div class="lx-rbar lx-rbar-top" aria-hidden="true"><img src="/assets/p7/lignox-logo-sm.webp" width="94" height="30" alt=""></div><header class="dr-head">
        <p class="dp-kicker">گزارش LignoX 360 Deep · <bdi dir="ltr">${esc(R.model.id)} ${esc(R.model.version)}</bdi>${ctx.date ? " · " + esc(ctx.date) : ""}</p>
        ${ctx.activatedFor ? `<p class="dr-act-for">فعال‌شده برای <bdi dir="ltr">${esc(ctx.activatedFor)}</bdi></p>` : ctx.founder ? `<p class="dr-act-for">پیش‌نمایش بنیان‌گذار</p>` : ""}
        <h2 class="dr-title">نتیجه ارزیابی عمیق${ctx.orgName ? " — " + esc(ctx.orgName) : ""}</h2>
        ${ctx.intake ? (() => { const I = ctx.intake, row = (k, v) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : "";
          const C = I.contact || {};
          return `<dl class="dr-org">${row("نام و نام خانوادگی", C.name)}${row("موبایل", C.mobile)}${row("ایمیل", C.email)}${row("استان و شهر", C.city)}${row("صنعت", I.industry)}${row("نوع کسب‌وکار", I.businessType)}${row("تعداد کارکنان", I.employees)}${row("نوع تولید یا خدمات", I.productionType)}${row("شعب / سایت‌ها", I.branches)}${row("واحدهای سازمانی", I.units)}${row("نرم‌افزارهای فعلی", I.software)}${row("سطح بلوغ هدف", I.targetLevel)}${row("پاسخ‌دهنده", I.role)}${ctx.assessmentId ? `<div><dt>شناسه</dt><dd class="dr-id" dir="ltr">${esc(ctx.assessmentId)}</dd></div>` : ""}</dl>
            ${I.concern ? `<p class="dr-concern"><b>دغدغه اعلام‌شده:</b> ${esc(I.concern)}</p>` : ""}${I.criticalNeeds && I.criticalNeeds.length ? `<p class="dr-concern"><b>قابلیت‌های حیاتی اعلام‌شده:</b> ${esc(I.criticalNeeds.join("، "))}</p>` : ""}`; })() : ""}
        ${ctx.sendNote ? `<p class="x-send-note dp-noprint">${esc(ctx.sendNote)}</p>` : ""}
        ${demo ? `<p class="dr-demo" role="note"><b>داده نمایشی</b> — این گزارش از پاسخ‌های فرضی ساخته شده و درباره هیچ سازمان واقعی نیست.</p>` : ""}
        <div class="dp-actions dp-noprint"><button class="btn btn-primary" data-act="print">چاپ / ذخیره PDF</button><button class="btn btn-ghost dp-ghost" data-act="new">ارزیابی جدید</button></div>
        <nav class="dr-toc dp-noprint" aria-label="بخش‌های گزارش"><a href="#charts">نمودارها</a><a href="#blockers">موانع</a><a href="#roadmap">نقشه راه</a><a href="#actions">اقدامات</a><a href="#kpis">شاخص‌ها</a><a href="#domains">حوزه‌ها</a>${SX.toc.map(([id, l]) => `<a href="#${id}">${esc(l)}</a>`).join("")}</nav>
      </header>`;
    return { html: `<article class="dr" lang="fa" dir="rtl">${head}${summary}${chartsHtml}${blockersHtml}${roadHtml}${actHtml}${kpiHtml}${domHtml}${SX.html}${notes}<div class="lx-rbar lx-rbar-bot" aria-hidden="true"><span dir="ltr" lang="en">lignox.ir</span></div></article>`, derived: D };
  }

  root.LX360DeepReport = { render, derive, kpiDir, analyzeAll };
})(typeof self !== "undefined" ? self : this);
