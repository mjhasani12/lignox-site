/* LignoX 360 Deep — deterministic scoring engine (no language model).
 * Pure functions, no DOM. Browser: window.LX360Deep ; Node: module.exports.
 * Proposed model (LX360-DEEP 0.1.0) — requires validation and calibration.
 * Answers: { [questionId]: number | "dk" | "na" }
 *   likert5 -> 1..5 ; choice -> option index 0..4 ; "dk" = don't know (null, never 0) ; "na" = not applicable (excluded).
 * Output never contains percentages or confidence figures; completeness is a count.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LX360Deep = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const FA = "۰۱۲۳۴۵۶۷۸۹";
  const fa = n => String(n).replace(/\d/g, d => FA[d]);
  const HUMAN = "با تأیید انسانی";

  function applicable(q, intake) {
    const c = q.conditionalLogic;
    if (!c || !c.intake) return true;
    const v = (intake || {})[c.intake];
    if (c.notIn && v && c.notIn.includes(v)) return false;
    if (c.in && v && !c.in.includes(v)) return false;
    return true;
  }

  /** Score one answer 0..100, or null when unanswered / don't know / invalid. "na" returns undefined (excluded). */
  function scoreQuestion(q, bank, a) {
    if (a === "na") return undefined;
    if (a === undefined || a === null || a === "" || a === "dk") return null;
    const sc = bank.scales[q.scale];
    if (!sc) return null;
    const n = Number(a);
    if (!Number.isFinite(n)) return null;
    let s;
    if (sc.type === "likert5" || q.answerType === "likert5") {
      if (n < 1 || n > 5) return null;
      s = ((n - 1) / 4) * 100;
    } else {
      const o = sc.options && sc.options[n];
      if (!o || !Number.isFinite(o.score)) return null;
      s = o.score;
    }
    if (q.reverseScoring) s = 100 - s;
    return s;
  }

  const maturityOf = (cfg, s) => {
    if (s === null) return null;
    let m = cfg.maturityLevels[0];
    for (const l of cfg.maturityLevels) if (s >= l.min) m = l;
    return { level: m.level, name: m.name, label: "سطح " + fa(m.level) + " — " + m.name };
  };

  function compute(bank, cfg, intake, answers) {
    intake = intake || {}; answers = answers || {};
    const T = cfg.thresholds, minValid = cfg.domainMinValid, ins = cfg.statements.insufficient;
    const order = bank.domainOrder, fIdx = d => { const i = cfg.foundationOrder.indexOf(d); return i < 0 ? 99 : i; };
    const qById = {}, qScore = {};
    let total = 0, valid = 0, dk = 0, na = 0, unanswered = 0;
    const domains = {};
    const DIMS = ["define", "measure", "execute", "improve"];
    for (const d of order) domains[d] = { id: d, name: bank.domains[d].name, applicable: 0, valid: 0, dontKnow: 0, notApplicable: 0, unanswered: 0, wsum: 0, wtot: 0, dim: {}, qs: [] };
    for (const q of bank.questions) {
      qById[q.id] = q;
      const D = domains[q.category];
      if (!D || !applicable(q, intake)) continue;
      const a = answers[q.id], s = scoreQuestion(q, bank, a);
      if (s === undefined) { D.notApplicable++; na++; D.qs.push({ id: q.id, text: q.text, dimension: q.dimension || null, score: null, state: "na" }); continue; }
      D.applicable++; total++;
      if (s === null) { const st = a === "dk" ? "dk" : "unanswered"; if (a === "dk") { D.dontKnow++; dk++; } else { D.unanswered++; unanswered++; } D.qs.push({ id: q.id, text: q.text, dimension: q.dimension || null, score: null, state: st }); continue; }
      qScore[q.id] = s; D.valid++; valid++;
      D.qs.push({ id: q.id, text: q.text, dimension: q.dimension || null, score: Math.round(s), state: "valid" });
      const w = Number(q.weight) || 1; D.wsum += s * w; D.wtot += w;
      if (q.dimension) { const m = D.dim[q.dimension] || (D.dim[q.dimension] = { s: 0, w: 0, n: 0 }); m.s += s * w; m.w += w; m.n++; }
    }
    const domainList = order.map(d => {
      const D = domains[d], enough = D.valid >= minValid && D.wtot > 0;
      const score = enough ? Math.round(D.wsum / D.wtot) : null;
      const status = D.applicable === 0 && D.notApplicable === 0 ? "hidden" : enough ? (score < T.weakDomain ? "weak" : score >= T.strongDomain ? "strong" : "mid") : "insufficient";
      return { id: d, name: D.name, score, enough, status, scoreText: enough ? fa(score) + " از ۱۰۰" : status === "hidden" ? "برای نوع کسب‌وکار شما مطرح نیست" : ins, maturity: maturityOf(cfg, score),
        answered: D.valid, dontKnow: D.dontKnow, unansweredCount: D.unanswered, notApplicable: D.notApplicable, applicable: D.applicable,
        countText: fa(D.valid) + " از " + fa(D.applicable) + " پاسخ معتبر",
        dims: DIMS.reduce((o, k) => { const m = D.dim[k]; o[k] = enough && m && m.w > 0 ? Math.round(m.s / m.w) : null; return o; }, {}),
        questions: D.qs };
    });
    const byId = {}; domainList.forEach(d => { byId[d.id] = d; });
    const enoughDomains = domainList.filter(d => d.enough);
    let overall = null;
    if (enoughDomains.length >= cfg.overallMinDomains) {
      let s = 0, w = 0;
      for (const d of enoughDomains) { const dw = cfg.domainWeights[d.id] || 1; s += d.score * dw; w += dw; }
      overall = Math.round(s / w);
    }
    const dataD = byId.data, aiAllowed = !!(dataD && dataD.enough && dataD.score >= T.aiFoundationMin);

    // root-cause hypotheses
    const hyps = [];
    for (const r of cfg.hypothesisRules) {
      const D = byId[r.domain];
      if (!D || !D.enough) continue;
      const sc = r.questions.map(id => qScore[id]).filter(v => v !== undefined);
      if (sc.length < T.hypothesisMinAnswered) continue;
      const avg = sc.reduce((a, b) => a + b, 0) / sc.length;
      if (avg >= T.hypothesisSupported) continue;
      const weakQs = r.questions.filter(id => qScore[id] !== undefined && qScore[id] < T.weakQuestion);
      hyps.push({ domain: r.domain, domainName: D.name, hypothesis: r.hypothesis, evidence: weakQs.map(id => ({ id, text: qById[id].text })),
        evidenceText: fa(weakQs.length) + " از " + fa(sc.length) + " پرسش شاهد ضعیف",
        strength: avg < 20 && sc.length >= 3 ? "شواهد قوی در پاسخ‌ها" : "شواهد محتمل در پاسخ‌ها",
        symptoms: r.symptoms || [], solution: r.solution, kpi: r.kpi, _avg: avg, _f: fIdx(r.domain) });
    }
    hyps.sort((a, b) => a._avg - b._avg || a._f - b._f);

    // critical blockers
    // a triggered blocker in a domain without enough valid answers is shown as "needs more data", never as confirmed
    const allBlockers = cfg.criticalBlockers.filter(b => qScore[b.q] !== undefined && qScore[b.q] <= b.max)
      .map(b => { const dm = byId[qById[b.q].category], ok = !!(dm && dm.enough), sev = qScore[b.q] === 0 ? 3 : 2;
        return { question: b.q, domain: qById[b.q].category, domainName: dm.name, text: b.text, confirmed: ok,
          status: ok ? "confirmed" : "needsData", statusText: ok ? "تأییدشده در پاسخ‌ها" : "نیازمند داده بیشتر",
          severity: sev, severityText: sev === 3 ? "بحرانی" : "بالا" }; })
      .sort((a, b) => (b.confirmed - a.confirmed) || (b.severity - a.severity));
    const blockers = allBlockers;

    // recommendations, in priority order: supported hypotheses first, then weak domains by foundation order
    const recs = [], seen = new Set();
    const addRec = (sol, domain, source) => {
      if (!sol || !sol.text || seen.has(sol.text)) return;
      seen.add(sol.text);
      let text = sol.text;
      if (sol.type === "ai") { if (!aiAllowed) return; if (text.indexOf(HUMAN) < 0) text += " — " + HUMAN; }
      recs.push({ type: sol.type, typeName: (bank.solutionTypes || {})[sol.type] || sol.type, text, domain, domainName: byId[domain].name, source, domainScore: byId[domain].score });
    };
    hyps.forEach(h => addRec(h.solution, h.domain, "hypothesis"));
    const weak = domainList.filter(d => d.status === "weak").sort((a, b) => fIdx(a.id) - fIdx(b.id) || a.score - b.score);
    weak.forEach(d => (bank.domains[d.id].solutions || []).forEach(s => addRec(s, d.id, "domain")));
    const L = cfg.limits;
    const quickWins = recs.filter(r => cfg.quickWinTypes.includes(r.type)).slice(0, L.recommendationsPerType).map((r, i) => Object.assign({ priority: i + 1, priorityText: fa(i + 1) }, r));
    const structural = recs.filter(r => cfg.structuralTypes.includes(r.type)).slice(0, L.recommendationsPerType).map((r, i) => Object.assign({ priority: i + 1, priorityText: fa(i + 1) }, r));

    // KPIs
    const kpis = [], ks = new Set();
    const addK = (name, domain) => { if (name && !ks.has(name) && kpis.length < L.kpis) { ks.add(name); kpis.push({ name, domain, domainName: byId[domain].name }); } };
    hyps.forEach(h => addK(h.kpi, h.domain));
    weak.forEach(d => (bank.domains[d.id].kpis || []).slice(0, 2).forEach(k => addK(k, d.id)));

    // cross-domain links (both weak, both with enough data)
    const crossLinks = cfg.crossLinks.filter(l => byId[l.from] && byId[l.to] && byId[l.from].enough && byId[l.to].enough &&
      byId[l.from].score < T.crossLinkWeak && byId[l.to].score < T.crossLinkWeak)
      .map(l => ({ from: l.from, to: l.to, fromName: byId[l.from].name, toName: byId[l.to].name, text: l.text }));
    const linkMap = cfg.crossLinks.filter(l => byId[l.from] && byId[l.to] && byId[l.from].status !== "hidden" && byId[l.to].status !== "hidden").map(l => {
      const A = byId[l.from], B = byId[l.to], st = !(A.enough && B.enough) ? "insufficient" : (A.score < T.crossLinkWeak && B.score < T.crossLinkWeak) ? "weak" : "ok";
      return { from: l.from, to: l.to, fromName: A.name, toName: B.name, text: l.text, status: st };
    });

    // 90-day roadmap
    const ph = cfg.roadmap.phases, qw = quickWins.slice(), st = structural.slice();
    const roadmap = ph.map(p => {
      const items = [];
      if (p.blockers) blockers.filter(b => b.confirmed).forEach(b => items.push({ kind: "blocker", text: b.text, domainName: b.domainName }));
      qw.splice(0, p.quickWins || 0).forEach(r => items.push({ kind: "quick", text: r.text, typeName: r.typeName, domainName: r.domainName }));
      st.splice(0, p.structural || 0).forEach(r => items.push({ kind: "structural", text: r.text, typeName: r.typeName, domainName: r.domainName }));
      if (p.kpiBaseline && kpis.length) items.push({ kind: "kpi", text: "ثبت مقدار پایه و پایش ماهانه شاخص‌ها: " + kpis.slice(0, 5).map(k => k.name).join("، ") });
      if (!items.length) items.push({ kind: "info", text: "برای این مرحله اقدام اولویت‌داری از پاسخ‌ها استخراج نشد." });
      return { id: p.id, name: p.name, items };
    });

    const tl = Number(intake.targetLevel), tLvl = cfg.maturityLevels.find(l => l.level === tl);
    const target = tLvl ? { level: tLvl.level, score: tLvl.min, name: tLvl.name, label: "سطح " + fa(tLvl.level) + " — " + tLvl.name } : null;
    const aiAdvice = aiAllowed
      ? { allowed: true, text: "پایه داده برای آزمودن کاربردهای محدود AI کافی ارزیابی شد؛ هر پیشنهاد AI فقط نقش دستیار دارد و " + HUMAN + " اجرا می‌شود." }
      : { allowed: false, text: dataD && dataD.enough ? "پیش از هر اقدام AI، کیفیت و یکپارچگی داده باید بهبود یابد؛ پیشنهاد AI در این گزارش ارائه نمی‌شود." : "برای قضاوت درباره آمادگی AI، داده کافی از حوزه داده در دست نیست؛ پیشنهاد AI ارائه نمی‌شود." };

    return {
      model: { id: cfg.modelId, version: cfg.version, status: cfg.status, label: cfg.label, validation: cfg.statements.validation },
      completeness: { total, valid, dontKnow: dk, unanswered, notApplicable: na,
        text: fa(valid) + " از " + fa(total) + " پاسخ", dontKnowText: fa(dk) + " پاسخ «نمی‌دانم»" },
      overall: overall === null ? { score: null, text: ins, reason: "برای امتیاز کلی دست‌کم " + fa(cfg.overallMinDomains) + " حوزه با داده کافی لازم است.", maturity: null }
        : { score: overall, text: fa(overall) + " از ۱۰۰", maturity: maturityOf(cfg, overall), domainsUsed: enoughDomains.length },
      domains: domainList,
      strengths: domainList.filter(d => d.status === "strong").map(d => ({ id: d.id, name: d.name, scoreText: d.scoreText })),
      hypotheses: hyps.slice(0, L.hypotheses).map(h => { delete h._avg; delete h._f; return h; }),
      blockers, quickWins, structural, kpis, crossLinks, linkMap, roadmap, aiAdvice, target,
      maturityLevels: cfg.maturityLevels.map(l => ({ level: l.level, min: l.min, name: l.name })), domainMinValid: minValid, overallMinDomains: cfg.overallMinDomains,
      statements: { qc: "QC: در حال توسعه / تأییدنشده", aeis: "AEIS: چشم‌انداز", ai: cfg.statements.ai }
    };
  }

  function visibleQuestions(bank, intake, domain) {
    return bank.questions.filter(q => (!domain || q.category === domain) && applicable(q, intake));
  }

  return { compute, scoreQuestion, applicable, visibleQuestions, fa, HUMAN };
});
