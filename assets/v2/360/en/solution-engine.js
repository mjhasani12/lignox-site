/* LignoX 360 — solution engine (deterministic, rule-based; no AI calls).
 * Turns answers into actionable guidance using the versioned knowledge base:
 *   data/solutions-domains.v1.json (domain layer), data/solutions-scan.v1.json, data/solutions-deep.v1.json (one entry per question).
 * Selection combines: the answer pattern (weak/medium per question, domain scores, dimension pattern), industry, organisation size,
 * maturity level, declared critical needs and the stated concern. Too few valid answers -> “Not enough data”. English copy of /assets/v2/360/solution-engine.js.
 * Output is guidance, not a validated result. No percentages, no confidence figures. Does not touch scoring.
 * Browser: window.LX360Solutions ; Node (tests): module.exports
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LX360Solutions = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const INS = "Not enough data";
  const fa = n => String(n);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MIN_VALID = { scan: 10, deep: 30 };
  const NEED_MAP = { production_planning: "production", production_execution: "production", inventory_control: "inventory", purchasing_mrp: "procurement",
    order_management: "sales", customer_service: "customer", quality_mgmt: "quality", maintenance_cmms: "maintenance", product_data: "rnd", design_3d: "rnd",
    management_reporting: "data", process_workflow: "bpm", hr_attendance: "hr", payroll: "hr", accounting_finance: "finance", ecommerce: "marketing" };
  // English page: English keywords first; the Persian alternatives are kept so a concern typed in Persian still matches
  const CONCERN = [[/deliver|delay|late|lead.?time|deadline|due date|تحویل|تأخیر|تاخیر|دیرکرد|موعد/i, ["sales", "production"]], [/stock|inventor|warehouse|shortage|موجودی|انبار|کسری/i, ["inventory"]], [/quality|scrap|waste|return|rework|defect|کیفیت|ضایعات|مرجوعی|دوباره‌کاری|عیب/i, ["quality"]],
    [/cash|liquidity|profit|margin|pric|cost|receivable|financ|نقدینگی|سود|قیمت|هزینه|وصول|مالی/i, ["finance"]], [/staff|people|personnel|employee|hiring|recruit|turnover|نیرو|پرسنل|کارکنان|استخدام|خروج/i, ["hr"]], [/purchas|procure|supplier|supply|raw material|خرید|تأمین|تامین|مواد اولیه/i, ["procurement"]],
    [/machine|equipment|breakdown|repair|maintenance|دستگاه|خرابی|تعمیر/i, ["maintenance"]], [/report|data|statistic|گزارش|داده|آمار/i, ["data"]], [/sales|customer|market|فروش|مشتری|بازار/i, ["sales", "customer", "marketing"]], [/software|system|excel|ERP|نرم‌افزار|سیستم|اکسل/i, ["it", "bpm"]]];
  const SYSTEMIC = {
    define: { title: "Procedures, roles and standards are not written down", text: "In several areas, work relies on habit and people's memory; until the “right way” is written down, measurement and improvement will not last either.", tool: "SOPs, RACI, standard forms" },
    measure: { title: "Recording and measurement are weak", text: "The data needed to see the problem (time, scrap, stock, delivery) is not recorded; as a result, decisions are based on guesswork and the effect of actions cannot be seen.", tool: "Check sheet, indicator definition sheet, visual board" },
    execute: { title: "Execution and coordination between departments are unstable", text: "Even where a procedure exists, handover of work between departments is verbal and depends on individual follow-up; this pattern creates delays and rework.", tool: "Short coordination meeting, handover form, written schedule" },
    improve: { title: "The learning and improvement loop is not active", text: "Problems are fixed case by case, but the root cause is not examined and the lesson does not go back into the procedure; that is why issues recur.", tool: "PDCA, 5 Whys analysis, lessons-learned meeting" } };
  const HZ = [{ id: "d30", name: "30 days", from: 1, to: 4 }, { id: "d60", name: "60 days", from: 5, to: 8 }, { id: "d90", name: "90 days", from: 9, to: 13 },
    { id: "d180", name: "180 days", from: 14, to: 26 }, { id: "d365", name: "365 days", from: 27, to: 52 }];
  const QUAD = { quick: "Quick win", major: "Major project", fill: "Fill-in task", later: "Later / if capacity allows" };

  /* ---------- context ---------- */
  function sizeOf(intake) {
    const e = intake && intake.employees;
    return e === "1-9" ? "micro" : e === "10-49" ? "small" : e === "50-199" ? "medium" : e === "200-999" || e === "1000+" ? "large" : null;
  }
  function context(dkb, intake, maturityLevel, rows) {
    const I = intake || {}, group = (dkb.industryGroup || {})[I.industry] || "m", size = sizeOf(I);
    let lvl = Number.isFinite(maturityLevel) ? maturityLevel : null;
    if (lvl == null) { const v = rows.filter(r => r.score != null); if (v.length) { const a = v.reduce((s, r) => s + r.score, 0) / v.length; lvl = a < 40 ? 2 : a < 60 ? 3 : 4; } }
    const maturity = lvl == null ? null : lvl <= 2 ? "low" : lvl === 3 ? "mid" : "high";
    const boost = {};
    (I.criticalNeeds || []).forEach(n => { const d = NEED_MAP[n]; if (d) boost[d] = (boost[d] || 0) + 0.15; });
    const concern = String(I.concern || "");
    CONCERN.forEach(([re, ds]) => { if (re.test(concern)) ds.forEach(d => { boost[d] = (boost[d] || 0) + 0.15; }); });
    return { group, size, maturity, maturityLevel: lvl, boost, industry: I.industry || null };
  }
  const ownerFor = (owner, ctx) => (ctx.size === "micro" && !/\bCEO\b/.test(owner) ? "Owner / " + owner : owner);
  function weeksFor(w, ctx) {
    const k = ctx.size === "large" ? 1.5 : ctx.size === "micro" ? 0.75 : 1;
    return [Math.max(1, Math.round(w[0] * (k < 1 ? 1 : k))), Math.max(1, Math.round(w[1] * k))];
  }
  const levelOf = s => (s == null ? null : s <= 37.5 ? "weak" : s <= 62.5 ? "medium" : "ok");

  /* ---------- adapters: answers -> rows {id, domain, score|null, state, text} ---------- */
  function scanRows(LX, bank, intake, answers) {
    return LX.scanQuestions(bank, intake, answers).map(q => { const n = LX.normalize(bank, q, answers[q.id]);
      return { id: q.id, domain: q.category, score: n.status === "valid" ? n.score : null, state: n.status === "valid" ? "valid" : n.status, text: q.text }; });
  }
  function deepRows(R) {
    const out = [];
    (R.domains || []).forEach(d => { if (d.status === "hidden") return; (d.questions || []).forEach(q => out.push({ id: q.id, domain: d.id, score: q.state === "valid" ? q.score : null, state: q.state, text: q.text })); });
    return out;
  }
  function domainScores(rows, given) {
    const out = {};
    const by = {}; rows.forEach(r => { (by[r.domain] = by[r.domain] || []).push(r); });
    Object.keys(by).forEach(d => {
      const g = given && given[d];
      if (g !== undefined) { out[d] = g; return; }
      const v = by[d].filter(r => r.score != null); out[d] = v.length >= 2 ? Math.round(v.reduce((s, r) => s + r.score, 0) / v.length) : null;
    });
    return out;
  }

  /* ---------- core selection ---------- */
  function rank(kb, dkb, rows, dom, ctx) {
    const cands = [];
    rows.forEach(r => {
      const e = kb.questions[r.id]; if (!e || r.score == null) return;
      const lv = levelOf(r.score); if (lv === "ok") return;
      const ds = dom[r.domain];
      let w = (100 - r.score) * (e.crit === "high" ? 1.3 : 1) * (e.priority === 1 ? 1.15 : 1);
      if (ds != null && ds < 60) w *= 1 + (60 - ds) / 100;
      w *= 1 + (ctx.boost[r.domain] || 0);
      if (ctx.maturity === "low" && ["bpm", "data", "inventory", "rnd", "production", "sales"].includes(r.domain) && (e.dim === "define" || e.dim === "measure")) w *= 1.12;
      if (ctx.maturity === "high" && ["it", "data", "ai", "bpm"].includes(r.domain)) w *= 1.1;
      cands.push({ r, e, lv, w: Math.round(w * 10) / 10 });
    });
    return cands.sort((a, b) => (b.w - a.w) || (a.r.id < b.r.id ? -1 : 1));
  }
  function actionOf(c, dkb, ctx) {
    const D = dkb.domains[c.e.domain] || {};
    const w = weeksFor(c.e.weeks, ctx);
    return { id: c.r.id, domain: c.e.domain, domainName: D.name || c.e.domain, text: c.e.action, owner: ownerFor(D.owner || "CEO", ctx), weeks: w, priority: c.e.priority,
      kpi: c.e.kpi || (D.kpi && D.kpi.name) || null, prereq: c.e.prereq, effort: c.e.effort, dim: c.e.dim, level: c.lv, crit: c.e.crit, w: c.w, score: c.r.score,
      diagnosis: c.lv === "weak" ? c.e.diag : c.e.medium, solutions: c.e.solutions || [] };
  }
  function issueOf(d, list, dkb, ctx, dom, maxEv) {
    const D = dkb.domains[d] || {}, worst = list[0];
    const dims = []; list.forEach(c => { if (!dims.includes(c.e.dim)) dims.push(c.e.dim); });
    const causes = dims.slice(0, 2).map(k => (D.causes || {})[k]).filter(Boolean);
    return { domain: d, name: D.name || d, score: dom[d], title: worst.e.diag, level: worst.lv,
      diagnosis: worst.lv === "weak" ? worst.e.diag : worst.e.medium,
      evidence: list.slice(0, maxEv).map(c => ({ id: c.r.id, text: c.r.text, level: c.lv })),
      causes: causes.filter(Boolean), consequence: (D.impact || []).slice(0, 2), industryNote: (D.industry || {})[ctx.group] || "",
      owner: ownerFor(D.owner || "CEO", ctx), risk: D.risk || "", tools: D.tools || [], dims };
  }
  function base(kind, kb, dkb, rows, given, opts) {
    const o = opts || {}, valid = rows.filter(r => r.score != null);
    const dom = domainScores(rows, given);
    const ctx = context(dkb, o.intake, o.maturityLevel, rows);
    if (valid.length < MIN_VALID[kind]) return { insufficient: true, message: INS, reason: `At least ${fa(MIN_VALID[kind])} valid answers are needed to suggest solutions; ${fa(valid.length)} valid answers were recorded.`, ctx, valid: valid.length };
    const ranked = rank(kb, dkb, rows, dom, ctx);
    const byDom = {}; ranked.forEach(c => { (byDom[c.e.domain] = byDom[c.e.domain] || []).push(c); });
    const domOrder = Object.keys(byDom).sort((a, b) => {
      const sa = dom[a] == null ? 101 : dom[a], sb = dom[b] == null ? 101 : dom[b];
      const wa = byDom[a].reduce((s, c) => s + c.w, 0) * (1 + (ctx.boost[a] || 0)), wb = byDom[b].reduce((s, c) => s + c.w, 0) * (1 + (ctx.boost[b] || 0));
      return (sa - (ctx.boost[a] || 0) * 40) - (sb - (ctx.boost[b] || 0) * 40) || wb - wa || (a < b ? -1 : 1);
    });
    return { insufficient: false, dom, ctx, ranked, byDom, domOrder, valid: valid.length, notes: { size: ctx.size ? dkb.sizeNotes[ctx.size] : "", maturity: ctx.maturity ? dkb.maturityNotes[ctx.maturity] : "" } };
  }

  /* ---------- Scan: top 3 issues, 5 immediate actions, low-cost fixes, 30-day plan ---------- */
  function scan(kb, dkb, rows, given, opts) {
    const B = base("scan", kb, dkb, rows, given, opts); if (B.insufficient) return B;
    const { ctx, ranked, byDom, domOrder, dom } = B;
    if (!ranked.length) return Object.assign(B, { none: true, issues: [], actions: [], lowCost: [], plan: [] });
    const issues = domOrder.slice(0, 3).map(d => issueOf(d, byDom[d], dkb, ctx, dom, 2));
    // immediate actions: the strongest item of each issue first, then the rest by weight
    const seen = new Set(), actions = [];
    const push = c => { if (actions.length < 5 && !seen.has(c.e.action)) { seen.add(c.e.action); actions.push(actionOf(c, dkb, ctx)); } };
    issues.forEach(i => push(byDom[i.domain][0]));
    issues.forEach(i => byDom[i.domain].slice(1).forEach(push));
    ranked.forEach(push);
    const lowCost = []; const lcKey = new Set();
    ranked.slice(0, 12).forEach(c => { const k = c.e.domain + ":" + c.e.dim, D = dkb.domains[c.e.domain]; if (lowCost.length < 4 && !lcKey.has(k) && D && D.lowCost[c.e.dim]) { lcKey.add(k); lowCost.push({ domain: c.e.domain, domainName: D.name, text: D.lowCost[c.e.dim] }); } });
    const A = actions;
    const kpis = []; A.forEach(a => { if (a.kpi && !kpis.includes(a.kpi)) kpis.push(a.kpi); });
    const plan = [
      { week: 1, title: "Assign owners and start", tasks: [`Assign a named owner for each action below and announce it in a short management meeting.`, A[0] && A[0].text, A[1] && A[1].text].filter(Boolean) },
      { week: 2, title: "Carry out the immediate actions", tasks: [A[2] && A[2].text, A[3] && A[3].text, lowCost[0] && lowCost[0].text].filter(Boolean) },
      { week: 3, title: "Stabilize and record data", tasks: [A[4] && A[4].text, lowCost[1] && lowCost[1].text, kpis.length ? "Record the baseline value of these indicators: " + kpis.slice(0, 3).join(", ") : ""].filter(Boolean) },
      { week: 4, title: "Review and decide the next step", tasks: ["In a 45-minute meeting: which actions were done, what got in the way, and what the indicators show.", "Set a new deadline for each unfinished action, and set the second-month plan for the next area (" + (issues[1] ? issues[1].name : issues[0].name) + ")."] }
    ];
    return Object.assign(B, { issues, actions, lowCost, plan, kpis });
  }

  /* ---------- Deep: root causes, dependencies, roadmap 30..365, impact × effort, RACI, KPI, risks, prerequisites, tools, Gantt ---------- */
  function deep(kb, dkb, rows, given, opts) {
    const o = opts || {};
    const B = base("deep", kb, dkb, rows, given, opts); if (B.insufficient) return B;
    const { ctx, ranked, byDom, domOrder, dom } = B;
    const issues = domOrder.slice(0, 6).map(d => issueOf(d, byDom[d], dkb, ctx, dom, 3));
    // systemic root causes: dimension pattern over all valid answers
    const dimAgg = {}; rows.forEach(r => { const e = kb.questions[r.id]; if (!e || r.score == null) return; const a = dimAgg[e.dim] = dimAgg[e.dim] || { s: 0, n: 0, weak: 0, doms: new Set() }; a.s += r.score; a.n++; if (r.score <= 37.5) { a.weak++; a.doms.add(e.domain); } });
    const systemic = Object.keys(dimAgg).map(k => ({ dim: k, avg: Math.round(dimAgg[k].s / dimAgg[k].n), n: dimAgg[k].n, weak: dimAgg[k].weak, domains: [...dimAgg[k].doms].map(d => (dkb.domains[d] || {}).name || d) }))
      .filter(x => x.n >= 5 && x.avg < 55).sort((a, b) => a.avg - b.avg).slice(0, 3).map(x => Object.assign(x, SYSTEMIC[x.dim], { dimName: (dkb.dims || {})[x.dim] || x.dim }));
    // domain-level root causes (cause text per domain × dimension, with evidence count)
    const rc = {}; ranked.forEach(c => { const k = c.e.domain + ":" + c.e.dim, D = dkb.domains[c.e.domain]; if (!D) return; const x = rc[k] = rc[k] || { domain: c.e.domain, domainName: D.name, dim: c.e.dim, text: D.causes[c.e.dim], ids: [], w: 0 }; x.ids.push(c.r.id); x.w += c.w; });
    const rootCauses = Object.values(rc).sort((a, b) => b.w - a.w || (a.domain < b.domain ? -1 : 1)).slice(0, 6);
    // dependencies: model cross-links between weak domains
    const st = d => (dom[d] == null ? "na" : dom[d] < 50 ? "weak" : dom[d] < 75 ? "mid" : "ok");
    const links = (dkb.links || []).map(l => ({ from: l.from, to: l.to, fromName: (dkb.domains[l.from] || {}).name, toName: (dkb.domains[l.to] || {}).name, text: l.text, sf: st(l.from), stt: st(l.to) }))
      .filter(l => l.sf === "weak" && (l.stt === "weak" || l.stt === "mid")).sort((a, b) => (dom[a.from] - dom[b.from]) || (a.from < b.from ? -1 : 1));
    const order = (o.foundationOrder || []).filter(d => dom[d] != null && dom[d] < 60);
    // actions with horizons
    const seen = new Set(), acts = [];
    ranked.forEach(c => { if (acts.length < 24 && !seen.has(c.e.action)) { seen.add(c.e.action); acts.push(actionOf(c, dkb, ctx)); } });
    acts.forEach((a, i) => {
      const heavy = a.effort >= 4;
      a.hz = heavy ? (a.priority === 1 ? "d90" : "d180") : a.priority === 1 && i < 8 ? "d30" : a.dim === "improve" ? "d90" : i < 14 ? "d60" : "d90";
    });
    // transformation steps per weak foundation domain (structural, beyond 90 days)
    const struct = [];
    const weakIT = ["it", "data", "bpm"].some(d => dom[d] != null && dom[d] < 60);
    const opsWeak = ["production", "inventory", "procurement", "sales", "rnd"].filter(d => dom[d] != null && dom[d] < 60);
    if (opsWeak.length) struct.push({ hz: "d180", text: "Standardize master data (item and product coding, BOM, customers) and assign owners for it in these areas: " + opsWeak.map(d => dkb.domains[d].name).join(", "), owner: ownerFor((dkb.domains.data || {}).owner || "Data and reporting lead", ctx), kind: "structural", domain: "data" });
    if (weakIT || opsWeak.length) struct.push({ hz: "d180", text: "Define software requirements from the documented processes and compare several options (no purchase before the prerequisites are ready)", owner: ownerFor((dkb.domains.it || {}).owner || "IT lead", ctx), kind: "structural", domain: "it" });
    struct.push({ hz: "d365", text: "Phased rollout of the selected digital tool: pilot in one process, evaluate with indicators, then expand", owner: "CEO with the IT lead", kind: "structural", domain: "it" });
    struct.push({ hz: "d365", text: "Reassess the organization (Deep) and compare indicators with the baseline to set next year's plan", owner: "CEO", kind: "structural", domain: "strategy" });
    const roadmap = HZ.map(h => ({ id: h.id, name: h.name, items: acts.filter(a => a.hz === h.id).map(a => ({ text: a.text, owner: a.owner, domainName: a.domainName, id: a.id, kind: "action" })).concat(struct.filter(s => s.hz === h.id).map(s => ({ text: s.text, owner: s.owner, domainName: (dkb.domains[s.domain] || {}).name || "", kind: "structural" }))) }));
    // impact × effort (top 12)
    const W = o.weights || {};
    const matrix = acts.slice(0, 12).map((a, i) => {
      const impact = Math.max(1, Math.min(5, 1 + (100 - a.score) / 30 + (a.crit === "high" ? 0.6 : 0) + ((W[a.domain] || 1) > 1 ? 0.4 : 0) + ((ctx.boost[a.domain] || 0) > 0 ? 0.3 : 0)));
      const quad = impact >= 3 ? (a.effort <= 3 ? "quick" : "major") : (a.effort <= 3 ? "fill" : "later");
      return { n: i + 1, text: a.text, domainName: a.domainName, impact: Math.round(impact * 10) / 10, effort: a.effort, quad, quadName: QUAD[quad] };
    });
    // RACI-light
    const ceo = "CEO";
    const linkC = d => { const l = (dkb.links || []).find(x => x.to === d || x.from === d); const other = l ? (l.to === d ? l.from : l.to) : "bpm"; return ownerFor((dkb.domains[other] || {}).owner || "Process improvement lead", ctx); };
    const raci = acts.slice(0, 10).map(a => ({ text: a.text, R: a.owner, A: /\bCEO\b/.test(a.owner) ? ceo : ctx.size === "micro" ? "Owner" : ceo, C: linkC(a.domain), I: "Supervisors and staff of " + a.domainName }));
    // KPIs
    const kpis = []; acts.forEach(a => { if (a.kpi && !kpis.some(k => k.name === a.kpi) && kpis.length < 10) kpis.push({ name: a.kpi, domainName: a.domainName, owner: a.owner, baseline: "Record the baseline in the first month", review: a.dim === "measure" || a.priority === 1 ? "Weekly" : "Monthly" }); });
    // risks
    const risks = issues.slice(0, 4).map(i => ({ area: i.name, text: i.risk, kind: "inaction" }));
    const impl = { low: "Extra recording and paperwork for staff; keep forms short and explain why each entry is needed.", mid: "Actions abandoned after they start; weekly follow-up of decisions with an owner and a deadline is needed.", high: "Digital projects becoming complicated; start each rollout with a small pilot and acceptance criteria." };
    if (ctx.maturity) risks.push({ area: "Plan execution", text: impl[ctx.maturity], kind: "implementation" });
    risks.push({ area: "Software selection", text: "Buying software before processes are written down and master data is cleaned up makes current problems digital and more expensive.", kind: "implementation" });
    // digital-transformation prerequisites
    const PRE = ["bpm", "data", "rnd", "inventory", "it", "ai"];
    const prereqs = PRE.filter(d => dkb.domains[d] && dom[d] !== undefined).map(d => ({ domain: d, domainName: dkb.domains[d].name, text: dkb.domains[d].prereq, score: dom[d],
      status: dom[d] == null ? INS : dom[d] < 50 ? "Not in place" : dom[d] < 75 ? "Incomplete" : "In place" }));
    // management tools
    const tools = []; issues.forEach(i => i.tools.forEach(t => { if (tools.length < 10 && !tools.some(x => x.name === t)) tools.push({ name: t, domainName: i.name }); }));
    // Gantt (weeks 1..52)
    const gantt = [];
    roadmap.forEach((h, hi) => { const H = HZ[hi]; let k = 0;
      h.items.slice(0, h.id === "d30" || h.id === "d60" ? 5 : 4).forEach(it => {
        const span = H.to - H.from + 1, len = it.kind === "structural" ? span : Math.max(2, Math.min(span, Math.round(span * 0.6)));
        const start = Math.min(H.to - len + 1, H.from + (k % 3) * Math.max(1, Math.floor((span - len) / 2))); k++;
        gantt.push({ text: it.text, kind: it.kind === "structural" ? "structural" : hi === 0 ? "quick" : "action", start, end: start + len - 1, hz: h.name, domainName: it.domainName });
      }); });
    return Object.assign(B, { issues, systemic, rootCauses, links, order, actions: acts, roadmap, matrix, raci, kpis, risks, prereqs, tools, gantt, horizons: HZ });
  }

  /* ---------- HTML (shared by app, report page, Deep report, PDF) ---------- */
  const LV = { weak: "Weak", medium: "Partial" };
  const dayTxt = w => (w[0] === w[1] ? `Week ${fa(w[0])}` : `Weeks ${fa(w[0])} to ${fa(w[1])}`);
  const li = (arr, fn) => arr.map(fn).join("");
  function insufficientHtml(out, title) {
    return `<section class="sx" aria-label="${esc(title)}"><h3 class="sx-h">${esc(title)}</h3><p class="sx-ins"><b>${INS}.</b> ${esc(out.reason || "")}</p></section>`;
  }
  function ctxLine(out) {
    const c = out.ctx, bits = [];
    if (out.notes.size) bits.push(out.notes.size);
    if (out.notes.maturity) bits.push(out.notes.maturity);
    return bits.length ? `<p class="sx-ctx">${bits.map(esc).join(" ")}</p>` : "";
  }
  function issueCard(i, k, full) {
    return `<article class="sx-issue"><header><span class="sx-n">${fa(k + 1)}</span><div><p class="sx-dom">${esc(i.name)}, ${i.score != null ? `score ${fa(Math.round(i.score))} out of 100` : INS}</p><h4>${esc(i.title)}</h4></div></header>
      <div class="sx-cols"><div><h5>Likely causes</h5><ul>${li(i.causes, c => `<li>${esc(c)}</li>`)}</ul></div>
      <div><h5>Consequences</h5><ul>${li(i.consequence, c => `<li><b>${esc(c.area)}:</b> ${esc(c.text)}</li>`)}</ul></div></div>
      <p class="sx-ev"><b>Evidence from answers:</b> ${i.evidence.map(e => `“${esc(e.text)}” <span class="sx-lv sx-${e.level}">${LV[e.level]}</span>`).join("; ")}</p>
      ${full && i.industryNote ? `<p class="sx-ind"><b>Industry note:</b> ${esc(i.industryNote)}</p>` : ""}
      <p class="sx-own"><b>Suggested owner:</b> ${esc(i.owner)}</p></article>`;
  }
  function renderScan(out, o) {
    o = o || {};
    const title = "Practical solutions: from diagnosis to action";
    if (!out) return "";
    if (out.insufficient) return insufficientHtml(out, title);
    if (out.none) return `<section class="sx"><h3 class="sx-h">${title}</h3><p class="sx-ctx">No weak or partial practices were found in the answers. Write down your current procedures so they do not depend on individuals, and consider the Deep assessment for a more precise picture.</p></section>`;
    return `<section class="sx" aria-labelledby="sx-h"><p class="sx-k">Action guide · rule-based</p><h3 class="sx-h" id="sx-h">${title}</h3>
      <p class="sx-lede">Your organization's three main issues, based on the weakest areas and answers, with likely causes, immediate actions and a 30-day plan. These are action guidelines and should be confirmed in a management meeting.</p>
      ${ctxLine(out)}
      <h4 class="sx-h4">Three main issues</h4><div class="sx-issues">${out.issues.map((i, k) => issueCard(i, k, true)).join("")}</div>
      <h4 class="sx-h4">Five immediate actions</h4><ol class="sx-acts">${li(out.actions, a => `<li><p>${esc(a.text)}</p><small>Owner: ${esc(a.owner)} — ${dayTxt(a.weeks)}${a.kpi ? " — Indicator: " + esc(a.kpi) : ""}</small></li>`)}</ol>
      ${out.lowCost.length ? `<h4 class="sx-h4">Low-cost solutions (no software purchase)</h4><ul class="sx-low">${li(out.lowCost, l => `<li><b>${esc(l.domainName)}:</b> ${esc(l.text)}</li>`)}</ul>` : ""}
      <h4 class="sx-h4">Suggested 30-day plan</h4><div class="sx-plan">${li(out.plan, p => `<div class="sx-wk"><b>Week ${fa(p.week)}: ${esc(p.title)}</b><ul>${li(p.tasks, t => `<li>${esc(t)}</li>`)}</ul></div>`)}</div>
      ${o.deepNote ? `<p class="sx-next">${esc(o.deepNote)}</p>` : ""}</section>`;
  }
  /** compact version for the 5-page A4 brief of the Scan report */
  function renderScanBrief(out) {
    if (!out) return "";
    if (out.insufficient) return `<p><b>${INS}.</b> ${esc(out.reason || "")}</p>`;
    if (out.none) return `<p>No weak or partial practices were found in the answers.</p>`;
    return `<div class="sxb">${out.issues.map((i, k) => `<div class="sxb-i"><h3>${fa(k + 1)}. ${esc(i.name)}: ${esc(i.title)}</h3><p><b>Likely causes:</b> ${i.causes.map(esc).join("; ")}</p><p><b>Consequences:</b> ${i.consequence.map(c => esc(c.text)).join(" ")}</p>${i.industryNote ? `<p><b>Industry note:</b> ${esc(i.industryNote)}</p>` : ""}</div>`).join("")}
      <div class="bf-2"><div><h3>Five immediate actions</h3><ol>${li(out.actions, a => `<li>${esc(a.text)} <span class="sxb-m">(${esc(a.owner)} · ${dayTxt(a.weeks)})</span></li>`)}</ol></div>
      <div><h3>30-day plan</h3><ul>${li(out.plan, p => `<li><b>Week ${fa(p.week)}:</b> ${esc(p.tasks.slice(0, 2).join(" — "))}</li>`)}</ul>
      ${out.lowCost.length ? `<h3>Low-cost solutions</h3><ul>${li(out.lowCost.slice(0, 3), l => `<li>${esc(l.text)}</li>`)}</ul>` : ""}</div></div>
      <p class="bf-cap">Rule-based action guide drawn from the answers, industry, size and maturity level; confirm it in a management meeting before carrying it out.</p></div>`;
  }
  function tbl(head, rows, cls) {
    return `<div class="sx-tw"><table class="sx-t${cls ? " " + cls : ""}"><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td data-l="${esc(head[i])}">${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  /** Deep sections: returns {html, toc} — each block is a section the Deep report places after its own analysis. */
  function renderDeep(out, o) {
    o = o || {};
    const sec = (id, k, title, body, note) => `<section class="dr-sec sx-sec" id="${id}" aria-labelledby="${id}-h"><header class="dr-sh"><span class="dr-k">${k}</span><h3 id="${id}-h">${esc(title)}</h3>${note ? `<p>${esc(note)}</p>` : ""}</header>${body}</section>`;
    if (!out || out.insufficient) return { html: sec("sx-plan", o.k1 || "8", "Solution engine: root causes and transformation plan", `<p class="sx-ins"><b>${INS}.</b> ${esc((out && out.reason) || "")}</p>`), toc: [] };
    const lvTxt = v => (v >= 3.8 ? "High" : v >= 2.5 ? "Medium" : "Low");
    const s1 = sec("sx-root", o.k1 || "8", "Issue diagnosis and root-cause analysis", `${ctxLine(out)}
      ${out.systemic.length ? `<h4 class="sx-h4">Cross-cutting root causes (answer patterns across all areas)</h4><div class="sx-sys">${li(out.systemic, s => `<div><b>${esc(s.title)}</b><p>${esc(s.text)}</p><small>Dimension “${esc(s.dimName)}”: average ${fa(s.avg)} out of 100 across ${fa(s.n)} answers${s.domains.length ? "; mostly in " + esc(s.domains.slice(0, 5).join(", ")) : ""}; tools: ${esc(s.tool)}</small></div>`)}</div>` : `<p class="sx-ctx">No cross-cutting weakness pattern was found in any one dimension; the issues are area-specific.</p>`}
      <h4 class="sx-h4">Main issues by area</h4><div class="sx-issues sx-issues-2">${out.issues.map((i, k) => issueCard(i, k, true)).join("")}</div>
      <h4 class="sx-h4">Likely root causes, ordered by weight of evidence</h4>${tbl(["Likely root cause", "Area", "Evidence questions"], out.rootCauses.map(r => [esc(r.text), esc(r.domainName), `<bdi dir="ltr">${esc(r.ids.slice(0, 4).join(", "))}</bdi>`]))}`,
      "Rule-based and deterministic, combining answer patterns, industry, organization size and maturity level; root causes are hypotheses and must be confirmed with data and conversations.");
    const s2 = sec("sx-deps", o.k2 || "9", "Links between issues and the order to fix them", `${out.links.length ? tbl(["Weakness in", "Affects", "Why it matters"], out.links.map(l => [esc(l.fromName), esc(l.toName) + (l.stt === "weak" ? " <small>(itself also weak)</small>" : ""), esc(l.text)])) : `<p class="sx-ctx">No active link between weak areas was found in the model.</p>`}
      ${out.order.length ? `<h4 class="sx-h4">Suggested order of fixes (from foundation to outcome)</h4><ol class="sx-order">${li(out.order, d => `<li>${esc((o.names || {})[d] || d)}</li>`)}</ol>` : ""}`,
      "Based on the model's links between areas: fixing a weakness in a foundational area also reduces its effect on several other areas.");
    const s3 = sec("sx-road", o.k3 || "10", "Transformation roadmap: 30 to 365 days", `<div class="sx-hz">${li(out.roadmap, h => `<div class="sx-hzc"><h4>${esc(h.name)}</h4>${h.items.length ? `<ul>${li(h.items, i => `<li class="${i.kind === "structural" ? "sx-st" : ""}"><span>${esc(i.text)}</span><small>${esc(i.owner)}${i.domainName ? " — " + esc(i.domainName) : ""}</small></li>`)}</ul>` : `<p class="sx-ctx">No action in this horizon.</p>`}</div>`)}</div>
      <figure class="dr-fig dr-wide" aria-labelledby="solgantt-t"><figcaption><b id="solgantt-t">Gantt chart of corrective actions (52 weeks)</b><span>Immediate actions, corrective actions and structural steps across five horizons</span></figcaption>
        <div class="dr-chart" data-chart="solgantt" role="img" aria-label="Gantt chart of corrective actions" style="--h:${70 + Math.max(4, out.gantt.length) * 30}px"></div>
        <details class="dr-alt"><summary>Show data as a table</summary><div class="dr-tw">${tbl(["Action", "Horizon", "Start week", "End week"], out.gantt.map(g => [esc(g.text), esc(g.hz), fa(g.start), fa(g.end)]))}</div></details></figure>`,
      "Actions are derived from weak and partial answers; structural steps (master data, software) come only after the prerequisites are ready.");
    const s4 = sec("sx-mx", o.k4 || "11", "Priority, responsibility and indicators", `<h4 class="sx-h4">Impact × effort matrix</h4>${tbl(["#", "Action", "Area", "Impact", "Effort", "Category"], out.matrix.map(m => [fa(m.n), esc(m.text), esc(m.domainName), lvTxt(m.impact), lvTxt(m.effort), `<span class="sx-q sx-q-${m.quad}">${esc(m.quadName)}</span>`]))}
      <h4 class="sx-h4">Responsibilities (simple RACI)</h4>${tbl(["Action", "Responsible (R)", "Accountable (A)", "Consulted (C)", "Informed (I)"], out.raci.map(r => [esc(r.text), esc(r.R), esc(r.A), esc(r.C), esc(r.I)]), "sx-raci")}
      <h4 class="sx-h4">Tracking indicators</h4>${tbl(["Indicator", "Area", "Owner", "Baseline", "Review cycle"], out.kpis.map(k => [esc(k.name), esc(k.domainName), esc(k.owner), esc(k.baseline), esc(k.review)]))}`,
      "Impact and effort are rule-based estimates (low, medium, high), not measurements. Indicator baselines have not been recorded yet and will be measured in the first month.");
    const s5 = sec("sx-risk", o.k5 || "12", "Risks, digital transformation prerequisites and management tools", `<div class="sx-cols"><div><h4 class="sx-h4">Risks</h4><ul class="sx-low">${li(out.risks, r => `<li><b>${esc(r.area)}${r.kind === "inaction" ? " (inaction)" : ""}:</b> ${esc(r.text)}</li>`)}</ul></div>
      <div><h4 class="sx-h4">Suggested management tools</h4><ul class="sx-low">${li(out.tools, t => `<li><b>${esc(t.name)}</b> <small>— ${esc(t.domainName)}</small></li>`)}</ul></div></div>
      <h4 class="sx-h4">Digital transformation prerequisites</h4>${tbl(["Prerequisite", "Area", "Current state"], out.prereqs.map(p => [esc(p.text), esc(p.domainName), `<span class="sx-ps ${p.status === "In place" ? "ok" : p.status === "Incomplete" ? "mid" : p.status === INS ? "na" : "no"}">${esc(p.status)}</span>`]))}`,
      "Before buying or rolling out any software, ERP or smart tool, resolve the prerequisites marked “Not in place”. Smart QC: in development.");
    return { html: s1 + s2 + s3 + s4 + s5, toc: [["sx-root", "Root causes"], ["sx-road", "Transformation map"], ["sx-mx", "RACI and indicators"], ["sx-risk", "Prerequisites"]] };
  }

  return { scan, deep, scanRows, deepRows, renderScan, renderScanBrief, renderDeep, context, sizeOf, levelOf, INS, HZ };
});
