/*! LignoX 360 — deterministic rule engine (Scan). Proposed model, requires validation/calibration.
 * Pure functions, no DOM. Works in the browser (window.LX360) and in Node (module.exports) for tests.
 * Scores are produced ONLY by these rules; no language model touches them. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LX360 = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const ENGINE_VERSION = "0.1.0";
  const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const wmean = pairs => { let s = 0, w = 0; pairs.forEach(([v, k]) => { if (v != null && k > 0) { s += v * k; w += k; } }); return w ? s / w : null; };
  const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
  const r0 = x => (x == null ? null : Math.round(x));
  const faN = x => (x == null ? "نامشخص" : Math.round(x).toLocaleString("fa-IR"));
  const band = (bands, v) => { if (v == null) return null; for (const [lo, hi, label] of bands) if (v >= lo && v < hi) return label; return bands[bands.length - 1][2]; };

  /* ---------------- conditions & question selection ---------------- */
  function condOk(c, intake, answers) {
    if (!c) return true;
    if (c.all) return c.all.every(x => condOk(x, intake, answers));
    if (c.any) return c.any.some(x => condOk(x, intake, answers));
    if (c.intake) {
      const v = intake ? intake[c.intake] : undefined;
      if (v == null || v === "") return c.notIn ? true : false; // unknown intake: do not skip on notIn
      if (c.in) return c.in.includes(v);
      if (c.notIn) return !c.notIn.includes(v);
    }
    if (c.anyLow) return c.anyLow.some(id => { const a = answers && answers[id]; return a && typeof a.v === "number" && !a.dk && !a.na && a.v <= c.max; });
    return true;
  }

  function scanQuestions(bank, intake, answers) {
    const out = [];
    for (const d of bank.domainOrder) {
      for (const q of bank.questions) {
        if (q.category !== d) continue;
        if (q.level !== "scan" && q.level !== "followup") continue;
        if (condOk(q.conditionalLogic, intake, answers)) out.push(q);
      }
    }
    return out;
  }

  function normalize(bank, q, a) {
    if (!a) return { status: "missing", score: null };
    if (a.na) return { status: "na", score: null };
    if (a.dk) return { status: "dk", score: null };
    if (typeof a.v !== "number") return { status: "missing", score: null };
    if (q.answerType === "likert5") {
      let s = ((a.v - 1) / 4) * 100;
      if (q.reverseScoring) s = 100 - s;
      return { status: "valid", score: clamp(s), raw: a.v };
    }
    if (q.answerType === "choice") {
      const opt = bank.scales[q.scale].options[a.v];
      if (!opt) return { status: "missing", score: null };
      return { status: "valid", score: opt.score, raw: a.v };
    }
    return { status: "missing", score: null };
  }

  function answerLabel(bank, q, a) {
    if (!a) return "بی‌پاسخ";
    if (a.na) return "نامرتبط";
    if (a.dk) return "نمی‌دانم";
    const sc = bank.scales[q.scale];
    if (q.answerType === "likert5") return sc.labels[a.v - 1];
    if (q.answerType === "choice") return (sc.options[a.v] || {}).label || "";
    return "";
  }

  /* ---------------- main computation ---------------- */
  const OWNERS = { strategy: "مدیرعامل و هیئت‌مدیره", leadership: "مدیرعامل", structure: "مدیرعامل / مدیر منابع انسانی", culture: "مدیرعامل و مدیران ارشد",
    hr: "مدیر منابع انسانی", finance: "مدیر مالی", sales: "مدیر فروش", marketing: "مدیر بازاریابی", customer: "مدیر فروش / خدمات پس از فروش",
    production: "مدیر تولید و برنامه‌ریزی", quality: "مدیر کیفیت", inventory: "مسئول انبار / مدیر زنجیره تأمین", procurement: "مدیر خرید و تأمین",
    maintenance: "مدیر فنی / نگهداری", rnd: "مدیر مهندسی محصول", bpm: "مدیر سیستم‌ها و روش‌ها / مالکان فرایند", it: "مسئول فناوری اطلاعات",
    data: "مسئول داده و گزارش‌گیری", ai: "مسئول تحول دیجیتال", risk: "مدیرعامل / مسئول ریسک" };
  const IMPACT_W = { production: 1, sales: 1, finance: 1, inventory: 0.95, procurement: 0.9, quality: 0.9, leadership: 0.9, bpm: 0.9, data: 0.85 };
  const HORIZONS = ["فوری", "۳۰ روزه", "۹۰ روزه", "۱۸۰ روزه", "۳۶۵ روزه"];

  const DOMAIN_GROUPS = [
    {id: "governance", name: "حاکمیت و افراد", domains: ["strategy", "leadership", "structure", "culture", "hr"]},
    {id: "commercial", name: "مالی و بازار", domains: ["finance", "sales", "marketing", "customer"]},
    {id: "operations", name: "عملیات و زنجیره تأمین", domains: ["production", "quality", "inventory", "procurement", "maintenance", "rnd"]},
    {id: "digital", name: "فرایند، فناوری و ریسک", domains: ["bpm", "it", "data", "ai", "risk"]}
  ];
  const PHASES = {diagnosis: "بررسی تشخیصی", pilot: "اجرای آزمایشی", rollout: "استقرار کامل", sustain: "تثبیت و پایش"};
  function accountableOwner(intake, activity, domain) {
    const lead = intake.role === "owner" ? "مالک کسب‌وکار" : intake.role === "ceo" ? "مدیرعامل" : "مسئول تصمیم‌گیر کسب‌وکار";
    const compact = intake.employees === "1-9" || (intake.employees === "10-49" && intake.units === "1-3");
    if (compact) return ["strategy", "leadership", "structure"].includes(domain)
      ? lead : lead + " با فردی که اکنون این کار را انجام می‌دهد";
    return activity + " (به تأیید مسئول تصمیم‌گیر و مطابق ساختار واقعی)";
  }

  function capabilityAssessment(capability, intake) {
    if (capability.status === "Unsupported") return "unsupported";
    if (capability.status === "Available" && capability.lastVerified && capability.evidence
        && (capability.industries || []).some(industry => industry === intake.industry || industry === "*")) return "registry_verified";
    if (["Beta", "Partial"].includes(capability.status)) return "limited";
    return "unconfirmed";
  }

  // Bounds describe admissible completions of the current route, not a statistical interval.
  function weightedEvidence(byId, weights, critical, contradictions, inverse = false) {
    const ids = Object.keys(weights).filter(id => byId[id] && byId[id].status !== "na");
    const valid = ids.filter(id => byId[id].status === "valid");
    const unknown = ids.filter(id => byId[id].status !== "valid");
    const disputed = new Set(contradictions.filter(pair => critical.includes(pair.a) || critical.includes(pair.b))
      .flatMap(pair => [pair.a, pair.b]));
    const uncertain = new Set([...unknown, ...ids.filter(id => disputed.has(id))]);
    const total = ids.reduce((sum, id) => sum + weights[id], 0);
    const validWeight = valid.reduce((sum, id) => sum + weights[id], 0);
    const score = id => inverse ? 100 - byId[id].score : byId[id].score;
    const endpoint = bound => wmean(ids.map(id => [uncertain.has(id) ? bound : score(id), weights[id]]));
    const unresolved = critical.filter(id => byId[id] && (uncertain.has(id) || byId[id].status === "na"))
      .map(id => ({id, question: byId[id].text, status: disputed.has(id) ? "conflict" : byId[id].status}));
    return {
      evidence: {valid: valid.length, applicable: ids.length, unknown: unknown.filter(id => byId[id].status === "dk").length,
        missing: unknown.filter(id => byId[id].status === "missing").length,
        notApplicable: Object.keys(weights).filter(id => byId[id]?.status === "na").length,
        notRouted: Object.keys(weights).filter(id => !byId[id]).length,
        weightedCoverage: total ? r0(validWeight * 100 / total) : null},
      unresolved, uncertain, bounds: total ? [endpoint(0), endpoint(100)] : null
    };
  }

  function computeAll(bank, registry, config, intake, answers, opts) {
    opts = opts || {};
    intake = intake || {}; answers = answers || {};
    const qs = scanQuestions(bank, intake, answers);
    const byId = {};
    const rows = qs.map(q => {
      const n = normalize(bank, q, answers[q.id]);
      const row = { id: q.id, domain: q.category, sub: q.subcategory, text: q.text, dim: q.dimension, crit: q.criticality, weight: q.weight,
        status: n.status, score: n.score, raw: n.raw, label: answerLabel(bank, q, answers[q.id]), reverse: q.reverseScoring };
      byId[q.id] = row; return row;
    });
    const S = id => (byId[id] && byId[id].status === "valid" ? byId[id].score : null);

    /* domains */
    const domains = {};
    for (const d of bank.domainOrder) {
      const dr = rows.filter(r => r.domain === d);
      const applicable = dr.filter(r => r.status !== "na");
      const valid = applicable.filter(r => r.status === "valid");
      const dk = applicable.filter(r => r.status === "dk");
      const appW = applicable.reduce((s, r) => s + r.weight, 0), valW = valid.reduce((s, r) => s + r.weight, 0);
      let status = "ok";
      if (!dr.length || !applicable.length) status = "na";
      else if (!valid.length || valW / appW < config.domainMinValidRatio) status = "insufficient";
      const score = status === "ok" ? wmean(valid.map(r => [r.score, r.weight])) : null;
      const dims = {};
      ["define", "measure", "execute", "improve"].forEach(k => { const v = valid.filter(r => r.dim === k); dims[k] = v.length ? mean(v.map(r => r.score)) : null; });
      domains[d] = { id: d, name: bank.domains[d].name, en: bank.domains[d].en, status, score: r0(score), exact: score, valid: valid.length, dk: dk.length,
        applicable: applicable.length, asked: dr.length, band: band(config.heatmapBands, score), dims,
        critical: valid.filter(r => r.crit === "high" && r.score <= config.criticalAnswerMax).map(r => r.id) };
    }
    const okDomains = Object.values(domains).filter(d => d.status === "ok");
    const appDomains = Object.values(domains).filter(d => d.status !== "na");

    /* confidence (DCI) */
    const applicableRows = rows.filter(r => r.status !== "na");
    const validRows = applicableRows.filter(r => r.status === "valid");
    const appW = applicableRows.reduce((s, r) => s + r.weight, 0);
    const valW = validRows.reduce((s, r) => s + r.weight, 0);
    const completeness = appW ? (valW / appW) * 100 : 0;
    const contradictions = [];
    for (const c of config.contradictions || []) {
      const A = byId[c.a], B = byId[c.b];
      if (!A || !B || A.status !== "valid" || B.status !== "valid") continue;
      const aHit = c.aMinScore != null ? A.score >= c.aMinScore : A.raw >= c.aMin;
      const bRawLow = B.reverse ? (6 - B.raw) <= c.bMax : B.raw <= c.bMax;
      if (aHit && bRawLow) contradictions.push({ a: c.a, b: c.b, text: c.text });
    }
    const reasons = [];
    let dci = completeness;
    const dkN = applicableRows.filter(r => r.status === "dk").length;
    if (dkN) reasons.push(config.reliability
      ? `${faN(dkN)} پاسخ «نمی‌دانم» از میانگین مشاهده‌شده کنار گذاشته شد و در پوشش معتبر حساب نشد.`
      : `${faN(dkN)} پاسخ «نمی‌دانم» (امتیاز را کم نمی‌کند، اطمینان را کاهش می‌دهد)`);
    const missN = applicableRows.filter(r => r.status === "missing").length;
    if (missN) reasons.push(`${faN(missN)} سؤال بی‌پاسخ`);
    if (contradictions.length) { dci -= Math.min(32, contradictions.length * config.indices.DCI.contradictionPenalty); reasons.push(`${faN(contradictions.length)} ناسازگاری احتمالی در پاسخ‌ها`); }
    const likertRaw = validRows.filter(r => typeof r.raw === "number" && r.id !== "SAL-02").map(r => r.raw);
    if (likertRaw.length >= 15) {
      const freq = {}; likertRaw.forEach(v => (freq[v] = (freq[v] || 0) + 1));
      if (Math.max(...Object.values(freq)) / likertRaw.length >= 0.9) { dci -= config.indices.DCI.straightLiningPenalty; reasons.push("بیشتر پاسخ‌ها یکسان انتخاب شده‌اند"); }
    }
    const needIntake = ["industry", "employees", "productionType", "software"];
    if (needIntake.some(k => !intake[k])) { dci -= config.indices.DCI.missingIntakePenalty; reasons.push("اطلاعات پایه سازمان ناقص است"); }
    reasons.push("ارزیابی تک‌نفره و مبتنی بر دیدگاه پاسخ‌دهنده است");
    dci = clamp(dci);
    const confidence = { value: r0(dci), level: dci >= 75 ? "بالا" : dci >= 50 ? "متوسط" : "پایین", completeness: r0(completeness), reasons, contradictions };
    const decisionOK = dci >= config.dciMinForDecision;

    /* indices */
    const idx = {};
    const mk = (key, value, status, extra) => (idx[key] = Object.assign({ key, name: config.indices[key].name, en: config.indices[key].en, value: value == null ? null : r0(value), status }, extra || {}));
    // OHI
    if (okDomains.length >= Math.min(config.ohiMinDomains, Math.ceil(appDomains.length * 0.5)) && okDomains.length) mk("OHI", mean(okDomains.map(d => d.exact)), "ok", { n: okDomains.length });
    else mk("OHI", null, "insufficient", { n: okDomains.length });
    // OMI
    {
      const dw = config.indices.OMI.dimensionWeights;
      const app = applicableRows.filter(r => (dw[r.dim] || 0) > 0), val = app.filter(r => r.status === "valid");
      if (val.length >= config.indexMinValidQuestions && val.length / Math.max(1, app.length) >= config.indexMinValidRatio) mk("OMI", wmean(val.map(r => [r.score, dw[r.dim] * r.weight])), "ok", { n: val.length });
      else mk("OMI", null, "insufficient", { n: val.length });
    }
    const qIndex = (key, weights) => {
      const app = Object.keys(weights).filter(id => byId[id] && byId[id].status !== "na");
      const val = app.filter(id => byId[id].status === "valid");
      if (val.length >= config.indexMinValidQuestions && val.length / Math.max(1, app.length) >= config.indexMinValidRatio) mk(key, wmean(val.map(id => [byId[id].score, weights[id]])), "ok", { n: val.length });
      else mk(key, null, "insufficient", { n: val.length });
    };
    qIndex("DMI", config.indices.DMI.weights);
    qIndex("ARI", config.indices.ARI.weights);
    qIndex("ERI", config.indices.ERI.weights);
    const blockers = [];
    for (const b of config.indices.ERI.blockers) { const s = S(b.q); if (s != null && s <= b.max) blockers.push(b); }
    if (idx.ERI.value != null && blockers.length) { idx.ERI.uncapped = idx.ERI.value; idx.ERI.value = Math.min(idx.ERI.value, config.indices.ERI.blockerCap); }
    idx.ERI.blockers = blockers.map(b => b.text);
    // ENI = complexity (intake) + pain (answers)
    {
      const E = config.indices.ENI, cx = E.complexity;
      const parts = []; Object.keys(cx).forEach(k => { const v = intake[k]; if (v != null && cx[k][v] != null) parts.push(cx[k][v]); });
      const complexity = parts.length >= 3 ? mean(parts) : null;
      const app = Object.keys(E.painWeights).filter(id => byId[id] && byId[id].status !== "na");
      const val = app.filter(id => byId[id].status === "valid");
      const pain = val.length >= config.indexMinValidQuestions ? wmean(val.map(id => [100 - byId[id].score, E.painWeights[id]])) : null;
      if (complexity != null && pain != null) mk("ENI", E.complexityWeight * complexity + E.painWeight * pain, "ok", { complexity: r0(complexity), pain: r0(pain), n: val.length });
      else mk("ENI", null, "insufficient", { complexity: r0(complexity), pain: r0(pain), n: val.length });
    }
    if (config.reliability) {
      for (const key of ["DMI", "ARI", "ERI", "ENI"]) {
        const spec = config.indices[key];
        const critical = key === "ERI" ? spec.blockers.map(blocker => blocker.q) : config.reliability.critical[key];
        const audit = weightedEvidence(byId, spec.weights || spec.painWeights, critical, contradictions, key === "ENI");
        let bounds = audit.bounds;
        if (bounds && key === "ERI") {
          if (blockers.length || spec.blockers.some(blocker => audit.uncertain.has(blocker.q))) {
            bounds[0] = Math.min(bounds[0], spec.blockerCap);
            // Keep the cap at the upper end only if a blocker is known and uncontested.
            if (blockers.some(blocker => !audit.uncertain.has(blocker.q))) bounds[1] = Math.min(bounds[1], spec.blockerCap);
          }
        }
        if (bounds && key === "ENI") {
          const possible = Object.entries(spec.complexity).map(([field, options]) =>
            Object.hasOwn(options, intake[field]) ? [options[intake[field]], options[intake[field]]] :
              [Math.min(...Object.values(options)), Math.max(...Object.values(options))]);
          bounds = bounds.map((pain, i) => spec.complexityWeight * mean(possible.map(pair => pair[i])) + spec.painWeight * pain);
        }
        const metric = idx[key];
        const weights = spec.weights || spec.painWeights;
        const sensitivity = metric.value == null ? [] : audit.unresolved
          .filter(factor => factor.status !== "na").map(factor => {
            const estimate = substitute => {
              const score = id => id === factor.id ? substitute : S(id);
              const average = wmean(Object.entries(weights).filter(([id]) => score(id) != null)
                .map(([id, weight]) => [key === "ENI" ? 100 - score(id) : score(id), weight]));
              if (key === "ERI" && spec.blockers.some(blocker => score(blocker.q) != null && score(blocker.q) <= blocker.max)) {
                return r0(Math.min(average, spec.blockerCap));
              }
              if (key === "ENI") {
                const terms = Object.entries(spec.complexity).flatMap(([field, options]) =>
                  Object.hasOwn(options, intake[field]) ? [options[intake[field]]] : []);
                return r0(spec.complexityWeight * mean(terms) + spec.painWeight * average);
              }
              return r0(average);
            };
            return {id: factor.id, atNormalizedMinimum: estimate(0), atNormalizedMaximum: estimate(100)};
          });
        metric.reliability = {
          status: metric.value == null ? "insufficient" : audit.unresolved.length ? "conditional" : "observed",
          evidence: audit.evidence, unresolved: audit.unresolved, sensitivity,
          range: metric.value == null || !bounds ? null : {min: r0(bounds[0]), max: r0(bounds[1])}
        };
      }
    }
    mk("EGI", null, "multi-respondent-only");

    /* maturity & target */
    const lv = idx.OMI.value == null ? null : config.maturityLevels.find(([lo, hi]) => idx.OMI.value >= lo && idx.OMI.value < hi);
    const maturity = lv ? { level: lv[2], name: lv[3], value: idx.OMI.value } : { level: null, name: "اطلاعات ناکافی", value: null };
    const targetLevel = String(intake.targetLevel || "3");
    const target = { level: +targetLevel, score: config.targetByLevel[targetLevel] || 60, source: intake.targetLevel ? "user" : "default" };

    /* findings */
    const findings = [];
    for (const d of bank.domainOrder) {
      const D = domains[d], lib = bank.domains[d];
      if (D.status !== "ok") continue;
      const isProblem = D.exact < config.problemThreshold;
      if (!isProblem && !D.critical.length) continue;
      const dr = rows.filter(r => r.domain === d);
      const low = dr.filter(r => r.status === "valid").sort((a, b) => a.score - b.score);
      const sev = isProblem ? 100 - D.exact : Math.max(55, 100 - (byId[D.critical[0]].score));
      const domainConf = (D.valid / Math.max(1, D.applicable)) * (dci / 100) * 100;
      findings.push({
        id: "F-" + lib.code, domain: d, domainName: lib.name,
        title: `${lib.name}: ${low[0] ? low[0].sub : lib.description}`,
        description: isProblem
          ? `امتیاز حوزه «${lib.name}» ${faN(D.exact)} از ۱۰۰ است (${D.band}). پاسخ‌ها نشانه‌هایی از «${lib.symptoms.slice(0, 2).join("» و «")}» را نشان می‌دهند.`
          : `میانگین حوزه «${lib.name}» قابل قبول است، اما دست‌کم یک پاسخ بحرانی در آن وجود دارد که نباید در میانگین پنهان بماند.`,
        hiddenCritical: !isProblem,
        severity: r0(sev), severityLabel: band(config.heatmapBands, 100 - sev),
        critical: D.critical.length > 0,
        frequency: "نامشخص — نیازمند داده در ارزیابی تخصصی",
        impact: lib.symptoms.join("، "),
        evidence: low.slice(0, 3).map(r => ({ q: r.id, text: r.text, answer: r.label, score: r0(r.score) })),
        missingInfo: dr.filter(r => r.status === "dk").map(r => r.text),
        hypotheses: lib.hypotheses.slice(0, 4),
        hypothesisNote: "ریشه‌ها فرضیه‌اند، نه علت قطعی؛ پیش از اقدام با داده و گفت‌وگو اعتبارسنجی شوند.",
        confidence: r0(domainConf), confidenceLabel: domainConf >= 70 ? "بالا" : domainConf >= 45 ? "متوسط" : "پایین",
        solutions: lib.solutions, kpis: lib.kpis,
        validation: ["بررسی داده‌های واقعی سه ماه اخیر مرتبط با این حوزه", "گفت‌وگو با مسئولان و کارکنان درگیر", "مقایسه رویه مستند با اجرای واقعی"],
        impactScore: r0(sev * (IMPACT_W[d] || 0.8)),
        urgency: r0(clamp((D.critical.length ? 80 : 50) + (sev - 50) * 0.4))
      });
    }
    findings.sort((a, b) => b.severity - a.severity);
    const strengths = okDomains.filter(d => d.exact >= 70 && !d.critical.length).sort((a, b) => b.exact - a.exact)
      .map(d => ({ domain: d.id, name: d.name, score: d.score }));
    const criticalIssues = rows.filter(r => r.status === "valid" && r.crit === "high" && r.score <= config.criticalAnswerMax)
      .map(r => ({ q: r.id, domain: r.domain, domainName: bank.domains[r.domain].name, text: r.text, answer: r.label }));

    /* ERP decision engine (brand-independent) */
    const ENI = idx.ENI.value, ERI = idx.ERI.value, DMI = idx.DMI.value, ARI = idx.ARI.value;
    const E = config.erp;
    const dscore = k => (domains[k] && domains[k].status === "ok" ? domains[k].exact : null);
    const mgmtAvg = mean(["strategy", "leadership", "structure", "culture", "bpm"].map(dscore).filter(x => x != null));
    const opsAvg = mean(["sales", "production", "inventory", "procurement", "quality", "data"].map(dscore).filter(x => x != null));
    const hasERP = intake.software === "erp";
    const erpUse = mean(["ERP-01", "ERP-02", "ERP-03"].map(S).filter(x => x != null));
    const integrationPain = mean(["BPM-02", "ITS-01", "STC-02"].map(S).filter(x => x != null).map(s => 100 - s));
    const swDomains = ["sales", "customer", "production", "inventory", "procurement", "quality", "maintenance", "data", "rnd"];
    const problemSw = swDomains.filter(k => dscore(k) != null && dscore(k) < config.problemThreshold);
    const SPECIAL = { sales: "CRM / نرم‌افزار فروش", customer: "CRM", production: "APS / MES", inventory: "WMS (نرم‌افزار انبار)", procurement: "نرم‌افزار خرید / MRP",
      quality: "QMS (مدیریت کیفیت)", maintenance: "CMMS (نگهداری و تعمیرات)", data: "BI / داشبورد", rnd: "PDM/PLM (مدیریت اطلاعات محصول)" };
    const ERP_T = {
      INSUFFICIENT: "اطلاعات ناکافی برای تصمیم درباره ERP",
      CONDITIONAL: "تصمیم ERP مشروط است؛ شواهد تکمیلی لازم است",
      KEEP_ERP: "نیاز به تعویض ERP دیده نمی‌شود؛ بهره‌برداری از ERP فعلی و اصلاح مدیریت و فرایندها اولویت دارد",
      ERP_FIX_FIRST: "پیش از هر تصمیم به تعویض، استقرار و بهره‌برداری از ERP فعلی بازبینی شود",
      NOT_NEEDED: "ERP فعلاً ضروری نیست",
      SIMPLE_TOOLS: "ابزارهای ساده‌تر از ERP کافی به نظر می‌رسند",
      PREPARE_FIRST: "ابتدا اصلاح ساختار، فرایندها و داده ضروری است",
      SPECIALIZED: "نرم‌افزار تخصصی (مانند CRM، WMS یا MES) مناسب‌تر از ERP جامع است",
      MODULAR: "ERP ماژولار و استقرار مرحله‌ای قابل بررسی است",
      INTEGRATED: "ERP یکپارچه قابل بررسی است",
      ERP_BI: "ERP همراه با BI و اتوماسیون مناسب است",
      AGENTIC: "سازمان می‌تواند راهکارهای پیشرفته Agentic را بررسی کند"
    };
    const unreliable = key => idx[key].reliability && idx[key].reliability.status !== "observed";
    const necessityRange = idx.ENI.reliability?.range;
    const necessityUnstable = necessityRange && [25, E.necessityLow, E.necessityHigh].some(
      t => necessityRange.min < t && necessityRange.max >= t
    );
    const readinessRange = idx.ERI.reliability?.range;
    const readinessUnstable = readinessRange && [E.readinessLow, E.readinessGood].some(
      t => readinessRange.min < t && readinessRange.max >= t
    );
    const useUnresolved = config.reliability && hasERP && ["ERP-01", "ERP-02", "ERP-03"]
      .some(id => byId[id] && !["valid", "na"].includes(byId[id].status));
    let code;
    if (!decisionOK || ENI == null) code = "INSUFFICIENT";
    else if (unreliable("ENI") || unreliable("ERI") || necessityUnstable || (ENI >= E.necessityLow && readinessUnstable) || useUnresolved) code = "CONDITIONAL";
    else if (hasERP) code = (erpUse == null || erpUse >= E.currentErpOk) ? "KEEP_ERP" : "ERP_FIX_FIRST";
    else if (ENI < E.necessityLow) code = ENI < 25 ? "NOT_NEEDED" : "SIMPLE_TOOLS";
    else if (ERI == null || ERI < E.readinessLow || blockers.length) code = "PREPARE_FIRST";
    else if (ENI < E.necessityHigh) code = (problemSw.length && problemSw.length <= 2 && (integrationPain == null || integrationPain < 50)) ? "SPECIALIZED" : "MODULAR";
    else if (ERI < E.readinessGood) code = "MODULAR";
    else if (ERI >= E.agenticERI && !unreliable("DMI") && !unreliable("ARI") && DMI != null && DMI >= E.agenticDMI && ARI != null && ARI >= E.agenticARI) code = "AGENTIC";
    else if (!unreliable("DMI") && DMI != null && DMI >= 50 && dscore("data") != null && dscore("data") < config.needThreshold) code = "ERP_BI";
    else code = "INTEGRATED";
    const f = faN;
    const why = [];
    if (ENI != null) why.push(`شاخص ضرورت ERP ${f(ENI)} است (پیچیدگی سازمان ${f(idx.ENI.complexity)}، شدت مشکلات یکپارچگی و اطلاعات ${f(idx.ENI.pain)}).`);
    if (ERI != null) why.push(`شاخص آمادگی استقرار ${f(ERI)} است${blockers.length ? " و مانع حیاتی دارد" : ""}.`);
    if (hasERP) why.push(`سازمان در حال حاضر ERP دارد؛ میانگین امتیاز بهره‌برداری از آن ${f(erpUse)} است. تعویض نرم‌افزار نتیجه پیش‌فرض نیست.`);
    if (code === "SPECIALIZED") why.push(`مشکلات نرم‌افزارپذیر عمدتاً در ${problemSw.map(k => bank.domains[k].name).join(" و ")} متمرکز است و درد یکپارچگی بین واحدها شدید نیست.`);
    if (mgmtAvg != null && mgmtAvg < 50) why.push(`میانگین حوزه‌های مدیریتی و فرایندی ${f(mgmtAvg)} است؛ بخشی از مسائل با نرم‌افزار حل نمی‌شود.`);
    const evidence = [];
    ["BPM-02", "ITS-01", "STC-02", "DAT-01", "SAL-01", "INV-01", "LEA-02", "BPM-01", "DAT-02"].forEach(id => { if (byId[id] && byId[id].status === "valid") evidence.push(`${byId[id].text} — پاسخ: ${byId[id].label}`); });
    const missing = [];
    if (!intake.monthlyOrders || intake.monthlyOrders === "unknown") missing.push("حجم تراکنش‌ها و سفارش‌های ماهانه");
    missing.push("هزینه خطاها و دوباره‌کاری به ریال", "بودجه و زمان‌بندی قابل تخصیص", "هزینه تغییر سیستم و توجیه اقتصادی");
    rows.filter(r => r.status === "dk").slice(0, 4).forEach(r => missing.push(r.text));
    if (code === "CONDITIONAL") why.push("دامنه نتایج ممکن از آستانه تصمیم عبور می‌کند یا عامل تصمیم‌ساز هنوز روشن نیست.");
    const nextStep = {
      CONDITIONAL: "پاسخ‌های حیاتی و ناسازگار را با مسئولان فرایند و مستندات بررسی کنید؛ تصمیم خرید یا استقرار را تا آن زمان باز بگذارید.",
      INSUFFICIENT: "تکمیل پاسخ‌های «نمی‌دانم» با کمک مسئولان واحدها یا انجام ارزیابی تخصصی",
      KEEP_ERP: "بازبینی نحوه استفاده از ERP فعلی، آموزش کاربران و اصلاح فرایندهایی که بیرون از سیستم انجام می‌شوند",
      ERP_FIX_FIRST: "عارضه‌یابی استقرار ERP فعلی (پوشش فرایند، کیفیت داده، آموزش) پیش از بررسی جایگزین",
      NOT_NEEDED: "تمرکز بر نظم فرایندها و ابزارهای ساده فعلی؛ بازنگری پس از رشد سازمان",
      SIMPLE_TOOLS: "استانداردسازی فایل‌ها و استفاده از ابزارهای ساده و هدفمند برای مشکلات مشخص",
      PREPARE_FIRST: "مستندسازی فرایندها، پاک‌سازی داده‌های پایه و جلب حمایت عملی مدیریت پیش از انتخاب نرم‌افزار",
      SPECIALIZED: "بررسی نرم‌افزار تخصصی برای حوزه‌های مسئله‌دار، با امکان اتصال در آینده",
      MODULAR: "تعریف نیازمندی‌ها و شروع با یک یا دو ماژول اولویت‌دار",
      INTEGRATED: "تهیه سند نیازمندی‌ها و مقایسه چند تأمین‌کننده ERP مستقل از برند",
      ERP_BI: "تهیه سند نیازمندی‌ها با تأکید بر داده و داشبورد، و مقایسه چند تأمین‌کننده",
      AGENTIC: "شروع با یک کاربرد کنترل‌شده ایجنت روی داده معتبر، همراه با نظارت انسانی"
    }[code];
    const alternativesText = {
      CONDITIONAL: ["تکمیل شواهد و بازبینی تصمیم"],
      INSUFFICIENT: ["تکمیل اطلاعات و تکرار ارزیابی"], KEEP_ERP: ["بهبود فرایند بدون تغییر نرم‌افزار", "ماژول یا ابزار مکمل برای شکاف‌های مشخص"],
      ERP_FIX_FIRST: ["بازاستقرار ERP فعلی", "ابزار مکمل", "در صورت شکست بازاستقرار: ارزیابی جایگزین"],
      NOT_NEEDED: ["ابزارهای فعلی با نظم بیشتر", "نرم‌افزار حسابداری یا فروش ساده"], SIMPLE_TOOLS: ["Excel استاندارد", "نرم‌افزار تخصصی سبک", "اصلاح فرایند"],
      PREPARE_FIRST: ["مشاوره فرایند و ساختار", "پروژه داده‌های پایه", "پس از آماده‌سازی: ERP ماژولار"],
      SPECIALIZED: ["ERP ماژولار", "اصلاح فرایند"], MODULAR: ["ERP یکپارچه", "نرم‌افزارهای تخصصی متصل"], INTEGRATED: ["ERP ماژولار مرحله‌ای", "ERP همراه با BI"],
      ERP_BI: ["ERP یکپارچه بدون BI پیشرفته", "BI روی سیستم‌های فعلی"], AGENTIC: ["ERP همراه با BI", "اتوماسیون فرایند بدون ایجنت"]
    }[code];
    const erp = { code, title: ERP_T[code], why, evidence: evidence.slice(0, 6), alternatives: alternativesText, missing: missing.slice(0, 7), next: nextStep,
      necessity: ENI, readiness: ERI, ...(config.reliability ? {status: code === "INSUFFICIENT" ? "insufficient" : code === "CONDITIONAL" ? "conditional" : "preliminary"} : {}), hasERP, mgmtAvg: r0(mgmtAvg), opsAvg: r0(opsAvg) };

    /* technology alternatives (12) */
    const SU = { "مناسب": 85, "قابل بررسی": 60, "پس از آماده‌سازی": 35, "فعلاً نامناسب": 15, "اطلاعات ناکافی": 0 };
    const alt = (name, s, reason) => ({ name, suitability: s, value: SU[s], reason });
    const isC = (...c) => c.includes(code);
    const alternatives = ["INSUFFICIENT", "CONDITIONAL"].includes(code) ? [] : [
      alt("ابزارهای فعلی", isC("NOT_NEEDED", "SIMPLE_TOOLS", "KEEP_ERP") ? "مناسب" : isC("SPECIALIZED", "PREPARE_FIRST") ? "قابل بررسی" : "فعلاً نامناسب", "بر اساس ضرورت ERP و وضعیت ابزارهای فعلی"),
      alt("اصلاح فرایندها", (mgmtAvg != null && mgmtAvg < 60) || (dscore("bpm") != null && dscore("bpm") < 60) ? "مناسب" : "قابل بررسی", "پیش‌نیاز هر راهکار نرم‌افزاری"),
      alt("نرم‌افزارهای تخصصی", isC("SPECIALIZED") ? "مناسب" : isC("SIMPLE_TOOLS", "MODULAR", "KEEP_ERP", "ERP_FIX_FIRST") ? "قابل بررسی" : isC("PREPARE_FIRST") ? "پس از آماده‌سازی" : "فعلاً نامناسب", "برای مشکلات متمرکز در یک یا دو حوزه"),
      alt("ERP ماژولار", isC("MODULAR") ? "مناسب" : isC("INTEGRATED", "ERP_BI", "SPECIALIZED") ? "قابل بررسی" : isC("PREPARE_FIRST") ? "پس از آماده‌سازی" : "فعلاً نامناسب", "استقرار مرحله‌ای با ریسک کمتر"),
      alt("ERP یکپارچه", isC("INTEGRATED", "ERP_BI", "AGENTIC") ? "مناسب" : isC("MODULAR") ? "قابل بررسی" : isC("PREPARE_FIRST") ? "پس از آماده‌سازی" : "فعلاً نامناسب", "برای پیچیدگی و پراکندگی بالا با آمادگی کافی"),
      alt("ERP همراه با BI", isC("ERP_BI", "AGENTIC") ? "مناسب" : isC("INTEGRATED") ? "قابل بررسی" : "فعلاً نامناسب", "وقتی نیاز تحلیلی و کیفیت داده هر دو مطرح است"),
      alt("اتوماسیون", !unreliable("ARI") && ARI != null && ARI >= 65 ? "مناسب" : ARI != null && ARI >= 45 ? "قابل بررسی" : "پس از آماده‌سازی", "وابسته به کیفیت داده و قواعد کنترل"),
      alt("سیستم‌های Agentic", isC("AGENTIC") ? "قابل بررسی" : ARI != null && ARI >= 50 ? "پس از آماده‌سازی" : "فعلاً نامناسب", "فقط با داده معتبر، حدود دسترسی و تأیید انسانی")
    ];

    /* LignoX fit engine (capability registry) */
    const factors = registry.statusFactors, capById = {}; registry.capabilities.forEach(c => (capById[c.id] = c));
    const needMap = {};
    const addNeed = (id, w, critical, from) => {
      if (!registry.needAreas[id]) return;
      const n = needMap[id] || (needMap[id] = { id, name: registry.needAreas[id].name, weight: 0, critical: false, from: [] });
      n.weight = Math.max(n.weight, w); n.critical = n.critical || critical; if (from) n.from.push(from);
    };
    for (const d of bank.domainOrder) {
      const D = domains[d]; if (D.status !== "ok" || D.exact >= config.needThreshold) continue;
      (bank.domains[d].needAreas || []).forEach(nid => addNeed(nid, (100 - D.exact) / 100, false, bank.domains[d].name));
    }
    (intake.criticalNeeds || []).forEach(nid => addNeed(nid, config.fit.criticalNeedWeight, true, "اعلام شما"));
    const needs = Object.values(needMap).map(n => {
      const caps = registry.needAreas[n.id].capabilities.map(cid => capById[cid]).filter(Boolean);
      const best = caps.reduce((m, c) => Math.max(m, factors[c.status] || 0), 0);
      const st = caps.length ? caps.slice().sort((a, b) => (factors[b.status] || 0) - (factors[a.status] || 0))[0].status : "Unverified";
      return Object.assign(n, { coverage: best, status: st, statusLabel: registry.statusLabels[st], capabilities: caps.map(c => ({ id: c.id, name: c.name, status: c.status, statusLabel: registry.statusLabels[c.status], limitations: c.limitations, prerequisites: c.prerequisites, ...(config.version === "0.2.1" ? {assessment: capabilityAssessment(c, intake)} : {}) })) });
    }).sort((a, b) => (b.critical - a.critical) || (b.weight - a.weight));
    const totW = needs.reduce((s, n) => s + n.weight, 0);
    const coverage = totW ? needs.reduce((s, n) => s + n.weight * n.coverage, 0) / totW : null;
    const uncoveredCritical = needs.filter(n => n.critical && n.coverage === 0);
    const uncovered = needs.filter(n => n.coverage === 0);
    const industry = intake.industry;
    const FIT_T = { REVIEW: "مناسب برای بررسی استقرار", PHASED: "مناسب برای استقرار مرحله‌ای", LIMITED: "مناسب برای استقرار محدود", COMPLEMENT: "نیازمند راهکار مکمل",
      CONDITIONAL: "پوشش عملکردی ثبت شد؛ تصمیم استقرار مشروط است",
      PREPARE: "نیازمند آماده‌سازی سازمان", NO_FIT: "عدم تناسب فعلی", INSUFFICIENT: "اطلاعات ناکافی" };
    let fitCode, fitNA = false; const fitNotes = [];
    const noSoftwareNeed = isC("NOT_NEEDED", "SIMPLE_TOOLS");
    if (!decisionOK) fitCode = "INSUFFICIENT";
    else if (!needs.length) { fitCode = "NO_FIT"; fitNA = true; fitNotes.push("نیاز نرم‌افزاری مشخصی در این ارزیابی تشخیص داده نشد؛ پیشنهاد LignoX موضوعیت ندارد."); }
    else if (industry === "service" || industry === "trade") { fitCode = "NO_FIT"; fitNA = true; fitNotes.push("تمرکز فعلی LignoX بر سازمان‌های تولیدی است؛ برای این نوع کسب‌وکار، راهکارهای دیگر مناسب‌ترند."); }
    else if (noSoftwareNeed && !uncoveredCritical.length && !(intake.criticalNeeds || []).length) { fitCode = "NO_FIT"; fitNA = true; fitNotes.push("در حال حاضر نیاز به نرم‌افزار جامع تشخیص داده نشد."); }
    else if (uncoveredCritical.length) {
      fitCode = coverage * 100 >= config.fit.complementMin ? "COMPLEMENT" : "NO_FIT";
      fitNotes.push(`قابلیت حیاتی موردنیاز شما در LignoX موجود یا تأییدشده نیست: ${uncoveredCritical.map(n => n.name).join("، ")}. بنابراین استقرار کامل LignoX توصیه نمی‌شود.`);
    }
    else if (code === "PREPARE_FIRST" || (ERI != null && ERI < E.readinessLow)) fitCode = "PREPARE";
    else if (coverage * 100 >= config.fit.reviewMin && industry === "furniture" && ERI != null && ERI >= E.readinessGood && (mgmtAvg == null || mgmtAvg >= 50)) fitCode = "REVIEW";
    else if (coverage * 100 >= config.fit.phasedMin) fitCode = "PHASED";
    else if (coverage * 100 >= config.fit.limitedMin) fitCode = "LIMITED";
    else fitCode = "NO_FIT";
    if (fitCode !== "INSUFFICIENT" && industry && industry !== "furniture" && !["service", "trade"].includes(industry)) fitNotes.push("پوشش LignoX برای این صنعت «قابل بررسی» است و تأییدشده نیست؛ پیش از تصمیم، دمو و آزمایش محدود ضروری است.");
    if (uncovered.length && !uncoveredCritical.length && fitCode !== "NO_FIT") fitNotes.push(`برای این نیازها راهکار مکمل لازم است: ${uncovered.map(n => n.name).join("، ")}.`);
    if (code === "KEEP_ERP" && fitCode !== "NO_FIT" && fitCode !== "INSUFFICIENT") fitNotes.push("چون ERP فعلی کار می‌کند، LignoX در بهترین حالت به‌عنوان مکمل برای شکاف‌های مشخص قابل بررسی است، نه جایگزین.");
    fitNotes.push("توصیه می‌شود سایر تأمین‌کنندگان ERP و نرم‌افزارهای تخصصی را نیز بررسی کنید.");
    if (config.reliability && ["CONDITIONAL", "INSUFFICIENT"].includes(code) && ["REVIEW", "PHASED", "LIMITED", "PREPARE"].includes(fitCode)) {
      fitCode = "CONDITIONAL";
      fitNotes.push("پوشش عملکردی نیازهای ثبت‌شده قابل گزارش است؛ آمادگی استقرار هنوز مشخص نیست.");
    }
    const LFI = config.reliability ? (coverage == null ? null : coverage * 100) : fitCode === "INSUFFICIENT" || fitNA || coverage == null ? null : coverage * 100;
    mk("LFI", LFI, LFI == null ? (fitCode === "INSUFFICIENT" ? "insufficient" : "not-applicable") : "ok");
    const fit = { code: fitCode, notApplicable: fitNA, title: FIT_T[fitCode], coverage: LFI == null ? null : r0(LFI), needs, uncoveredCritical: uncoveredCritical.map(n => n.name), notes: fitNotes, recommendOthers: true };

    /* consulting opportunities, referrals, solution distribution */
    const cons = {};
    findings.forEach(fd => {
      const key = bank.domains[fd.domain].consulting; const c = cons[key] || (cons[key] = { key, name: bank.consulting[key].name, items: bank.consulting[key].items, domains: [], score: 0 });
      c.domains.push(fd.domainName); c.score += fd.severity;
    });
    if (["PREPARE_FIRST", "MODULAR", "INTEGRATED", "ERP_BI", "ERP_FIX_FIRST"].includes(code)) {
      const c = cons.digital || (cons.digital = { key: "digital", name: bank.consulting.digital.name, items: bank.consulting.digital.items, domains: [], score: 0 });
      c.domains.push("آمادگی و انتخاب ERP"); c.score += 60;
    }
    const consulting = Object.values(cons).map(c => Object.assign(c, { intensity: r0(clamp(c.score / Math.max(1, c.domains.length))) })).sort((a, b) => b.score - a.score);
    const referrals = findings.map(fd => bank.domains[fd.domain].referral).filter(Boolean);
    const solutionsDistribution = {}; findings.forEach(fd => fd.solutions.forEach(s => (solutionsDistribution[s.type] = (solutionsDistribution[s.type] || 0) + 1)));

    /* roadmap */
    const requiresEvidence = config.reliability && ["CONDITIONAL", "INSUFFICIENT"].includes(code);
    const roadmap = [];
    const targeted = config.version === "0.2.1";
    if (dci < 75 || requiresEvidence) roadmap.push({ title: "اعتبارسنجی یافته‌ها", desc: "بررسی داده‌های واقعی و گفت‌وگو با مسئولان واحدها برای تأیید یا رد فرضیه‌ها", finding: "—", priority: "P0", horizon: "فوری", type: "management", owner: "مدیرعامل", kpi: "درصد یافته‌های اعتبارسنجی‌شده" });
    findings.forEach(fd => {
      const pr = fd.severity >= 75 && fd.critical ? "P0" : fd.severity >= 50 ? "P1" : fd.severity >= 30 ? "P2" : "P3";
      fd.solutions.forEach((s, i) => {
        if (requiresEvidence && s.type === "software") return;
        let h;
        if (["management", "structure"].includes(s.type)) h = fd.severity >= 75 && i === 0 ? 0 : 1;
        else if (s.type === "process") h = fd.severity >= 75 && i === 0 ? 1 : 2;
        else if (["training", "data", "infrastructure"].includes(s.type)) h = 2;
        else h = (ERI != null && ERI < E.readinessLow) || code === "PREPARE_FIRST" ? 4 : 3;
        roadmap.push({ title: s.text, desc: `در پاسخ به یافته «${fd.title}»`, finding: fd.id, priority: pr, horizon: HORIZONS[h], horizonIndex: h, type: s.type,
          owner: OWNERS[fd.domain], kpi: fd.kpis[0], prerequisites: s.type === "software" ? "فرایند مستند و داده پایه تمیز" : "—", risk: s.type === "software" ? "استقرار بدون آماده‌سازی" : "اجرا نشدن به علت مشغله روزمره" });
      });
    });
    if (targeted) {
      const byFinding = new Map(findings.map(finding => [finding.id, finding]));
      // Defaults refer to the bounded scope described by the phase, pending actual dates and staffing.
      const plans = {management: ["diagnosis", 7], structure: ["pilot", 21], process: ["pilot", 21],
        training: ["pilot", 14], data: ["pilot", 21], infrastructure: ["pilot", 30], software: ["pilot", 30]};
      const sortPriority = {P0: 0, P1: 1, P2: 2, P3: 3};
      const hasValidation = roadmap.some(action => action.finding === "—");
      for (const [index, action] of roadmap.entries()) {
        const finding = byFinding.get(action.finding);
        const [phase, duration] = finding ? (plans[action.type] || ["diagnosis", 7]) : ["diagnosis", 7];
        const urgent = finding?.critical && ["data", "it", "risk", "quality"].includes(finding.domain);
        action.id = "S-" + (index + 1);
        action.phase = phase;
        action.priority = !finding ? "P2" : urgent && phase === "diagnosis" ? "P0" : finding.critical || finding.severity >= 75 ? "P1" :
          finding.severity >= 50 ? "P2" : "P3";
        action.owner = accountableOwner(intake, finding ? "مالک فعلی فرایند " + finding.domainName : "مسئول گردآوری شواهد", finding?.domain);
        action.stageLabel = PHASES[action.phase];
        const begin = phase === "pilot" && hasValidation ? 7 : 0;
        action.window = [begin, begin + duration];
        action.horizon = "روز " + action.window[0] + " تا " + action.window[1];
        action.dependsOn = begin ? ["S-1"] : [];
        action.kpi = !finding ? "درصد یافته‌های اعتبارسنجی‌شده" : phase === "diagnosis"
          ? "درصد موارد بررسی‌شده طبق چک‌لیست" : "نرخ پذیرش نمونه اجرای آزمایشی";
        action.kpiSpec = phase === "diagnosis"
          ? {numerator: "موارد بررسی و تأییدشده", denominator: "موارد برنامه‌ریزی‌شده برای بررسی", unit: "percent", direction: "increase"}
          : {numerator: "نمونه‌های پذیرفته‌شده طبق معیار از پیش ثبت‌شده", denominator: "نمونه‌های اجرای آزمایشی بررسی‌شده", unit: "percent", direction: "increase"};
      }
      roadmap.sort((a, b) => a.window[0] - b.window[0] || sortPriority[a.priority] - sortPriority[b.priority]);
    } else {
      roadmap.forEach(r => { if (r.horizonIndex == null) r.horizonIndex = HORIZONS.indexOf(r.horizon); });
      roadmap.sort((a, b) => a.horizonIndex - b.horizonIndex || a.priority.localeCompare(b.priority));
    }

    /* explicit statements (section 11) */
    if (targeted) {
      for (const action of roadmap) {
        const original = action.title;
        if (action.phase === "pilot") action.title = "آزمون محدود: " + original;
        action.horizonIndex = action.window[1] <= 7 ? 0 : action.window[1] <= 30 ? 1 : 2;
      }
    }
    const statements = [];
    if (code === "NOT_NEEDED") statements.push("سازمان در حال حاضر به ERP نیاز ندارد.");
    if (code === "SIMPLE_TOOLS") statements.push("ابزارهای ساده‌تر از ERP برای وضعیت فعلی مناسب‌ترند.");
    if (!requiresEvidence && !hasERP && ENI != null && ENI >= E.necessityLow && (ERI == null || ERI < E.readinessLow || blockers.length)) statements.push("سازمان برای استقرار ERP آماده نیست؛ ابتدا آماده‌سازی لازم است.");
    if (mgmtAvg != null && mgmtAvg < 50 && (opsAvg == null || mgmtAvg <= opsAvg + 5)) statements.push("بخش مهمی از مشکلات سازمان مدیریتی است و با نرم‌افزار حل نمی‌شود.");
    if (dscore("bpm") != null && dscore("bpm") < 50) statements.push("بخشی از مشکلات با اصلاح و مستندسازی فرایندها قابل بررسی است.");
    if (code === "SPECIALIZED") statements.push("سازمان به نرم‌افزار تخصصی برای حوزه‌های مشخص نیاز دارد: " + problemSw.map(k => SPECIAL[k]).join("، ") + ".");
    if (["MODULAR", "INTEGRATED", "ERP_BI", "AGENTIC"].includes(code) && fitCode === "NO_FIT") statements.push("سازمان به ERP نیاز دارد، اما LignoX در حال حاضر گزینه مناسبی برای آن نیست.");
    if (fitCode === "COMPLEMENT" || (uncovered.length && fitCode !== "NO_FIT")) statements.push("سازمان به راهکارهای مکمل در کنار هر نرم‌افزار اصلی نیاز دارد.");
    if (coverage != null && coverage >= 0.35 && coverage < 0.75 && !["NO_FIT", "INSUFFICIENT"].includes(fitCode)) statements.push("LignoX می‌تواند بخشی از مسائل سازمان را پوشش دهد.");
    if (fitCode === "PHASED") statements.push("LignoX می‌تواند گزینه‌ای برای استقرار مرحله‌ای باشد.");
    if (code === "KEEP_ERP") statements.push("تعویض ERP فعلی ضروری به نظر نمی‌رسد؛ اصلاح مدیریت و فرایندها اولویت دارد.");
    if (requiresEvidence) statements.push(ERP_T[code]);
    else if (!decisionOK) statements.push("اطلاعات برای نتیجه‌گیری کافی نیست؛ بررسی تکمیلی پیشنهاد می‌شود.");

    /* internal opportunity scoring — never shown to the respondent; not mixed into any diagnostic index */
    const avgSev = findings.length ? mean(findings.map(x => x.severity)) : 0;
    const breadth = appDomains.length ? (findings.length / appDomains.length) * 100 : 0;
    const matGap = idx.OMI.value == null ? 0 : clamp(((target.score - idx.OMI.value) / target.score) * 100);
    const mgmtNeed = mgmtAvg == null ? 0 : 100 - mgmtAvg;
    const changeReady = mean(["LEA-02", "CUL-01"].map(S).filter(x => x != null)) || 0;
    const cos = clamp(0.25 * avgSev + 0.2 * breadth + 0.15 * matGap + 0.25 * mgmtNeed + 0.1 * changeReady + 0.05 * (opts.contactConsent ? 100 : 50));
    let sos;
    const base = 0.35 * (ENI || 0) + 0.35 * (LFI || 0) + 0.2 * (ERI || 0) + 0.1 * avgSev;
    if (["REVIEW", "PHASED", "LIMITED", "COMPLEMENT"].includes(fitCode)) sos = base;
    else if (fitCode === "PREPARE") sos = base * 0.6;
    else sos = Math.min(25, base * 0.3);
    if (code === "KEEP_ERP") sos = Math.min(sos, 40);
    const T = config.opportunity.leadThreshold;
    let leadClass;
    if (!decisionOK || code === "CONDITIONAL") leadClass = "Insufficient Information";
    else if (sos >= T && cos >= T) leadClass = "Hybrid Lead";
    else if (sos >= T) leadClass = "Software Lead";
    else if (fitCode === "PREPARE" && ENI != null && ENI >= 50 && cos < T) leadClass = "ERP Readiness Lead";
    else if (cos >= T) leadClass = "Consulting Lead";
    else if (findings.length || (ENI != null && ENI >= 35)) leadClass = "Future Opportunity";
    else leadClass = "Not Suitable";
    const internal = { SOS: r0(sos), COS: r0(cos), leadClass };

    return {
      engineVersion: config.reliability ? config.version : ENGINE_VERSION, modelVersion: config.version, modelId: config.modelId, bankVersion: bank.version, registryVersion: registry.version,
      label: config.label, rows, domains, indices: idx, maturity, target, confidence, findings, strengths, criticalIssues, erp, alternatives, fit,
      consulting, referrals, solutionsDistribution, roadmap, statements, internal, asked: rows.length,
      ...(targeted ? {radarGroups: DOMAIN_GROUPS} : {})
    };
  }

  /* ---------------- lead form helpers (frontend only; backend is pluggable) ---------------- */
  const toLatin = s => String(s || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  function normPhone(p) { return toLatin(p).replace(/[\s\-()]/g, ""); }
  function validPhone(p) { const s = normPhone(p); return /^(?:\+98|0098|0)?9\d{9}$/.test(s) || /^\+[1-9]\d{6,14}$/.test(s) || /^0\d{10}$/.test(s); }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || "").trim()); }
  function validateLead(form, consents) {
    const errors = {};
    if (consents.email || consents.contact) {
      if (!form.name || form.name.trim().length < 2) errors.name = "نام و نام خانوادگی را وارد کنید.";
      if (!form.org || form.org.trim().length < 2) errors.org = "نام سازمان را وارد کنید.";
    }
    if (consents.email && !validEmail(form.email)) errors.email = "برای ارسال گزارش، ایمیل معتبر لازم است.";
    else if (form.email && !validEmail(form.email)) errors.email = "قالب ایمیل درست نیست.";
    if (consents.contact && !validPhone(form.mobile)) errors.mobile = "برای تماس، شماره موبایل معتبر (ایران یا بین‌المللی با +) لازم است.";
    else if (form.mobile && !validPhone(form.mobile)) errors.mobile = "قالب شماره موبایل درست نیست.";
    if (form.orgPhone && !validPhone(form.orgPhone)) errors.orgPhone = "قالب شماره تلفن درست نیست.";
    return errors;
  }
  function buildLeadPayload(result, intake, form, consents, meta) {
    meta = meta || {};
    const summary = { modelVersion: result.modelVersion, bankVersion: result.bankVersion, indices: Object.fromEntries(Object.values(result.indices).map(i => [i.key, i.value])),
      maturity: result.maturity.level, confidence: result.confidence.value, erp: result.erp.code, fit: result.fit.code,
      topFindings: result.findings.slice(0, 5).map(f => f.title) };
    const p = { assessmentId: meta.assessmentId, createdAt: meta.createdAt, consentVersion: "1.0", consents: { email: !!consents.email, contact: !!consents.contact, at: meta.consentAt || null } };
    if (consents.email) Object.assign(p, { email: String(form.email).trim(), name: form.name, org: form.org, summary, sendReportToUser: true });
    if (consents.contact) Object.assign(p, {
      name: form.name, org: form.org, position: form.position || "", mobile: normPhone(form.mobile), email: form.email || "", orgPhone: form.orgPhone || "", city: form.city || "",
      website: form.website || "", notes: form.notes || "", intake, summary, notifyFounder: true, internal: result.internal,
      consulting: result.consulting.map(c => c.name), needsOutsideLignoX: result.fit.needs.filter(n => n.coverage === 0).map(n => n.name)
    });
    if (!consents.contact) { delete p.internal; p.notifyFounder = false; delete p.mobile; delete p.intake; }
    return p;
  }
  async function submitLead(payload, env) {
    env = env || {};
    const endpoint = env.endpoint;
    if (!payload.consents.email && !payload.consents.contact) return { status: "nothing_to_send" };
    if (!endpoint) return { status: "not_configured" };
    const storage = env.storage, key = "lx360.pendingLead";
    try {
      const res = await (env.fetchImpl || fetch)(endpoint.replace(/\/$/, "") + "/v1/leads", {
        method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": payload.assessmentId || "" }, body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      if (storage) storage.removeItem(key);
      return { status: "sent" };
    } catch (e) {
      if (storage) storage.setItem(key, JSON.stringify({ payload, failedAt: new Date().toISOString(), error: String(e && e.message || e) }));
      return { status: "failed", queued: !!storage, error: String(e && e.message || e) };
    }
  }

  function newAssessmentId(now) {
    const d = now || new Date();
    const rnd = Math.random().toString(36).slice(2, 7).toUpperCase();
    return `LX360-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${rnd}`;
  }

  return { ENGINE_VERSION, DOMAIN_GROUPS, PHASES, accountableOwner, capabilityAssessment, condOk, scanQuestions, normalize, answerLabel, computeAll, validateLead, buildLeadPayload, submitLead, validPhone, validEmail, normPhone, newAssessmentId };
});
