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
  const faN = x => (x == null ? "unknown" : Math.round(x).toLocaleString("en-US"));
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
    if (!a) return "Unanswered";
    if (a.na) return "Not applicable";
    if (a.dk) return "Don't know";
    const sc = bank.scales[q.scale];
    if (q.answerType === "likert5") return sc.labels[a.v - 1];
    if (q.answerType === "choice") return (sc.options[a.v] || {}).label || "";
    return "";
  }

  /* ---------------- main computation ---------------- */
  const OWNERS = { strategy: "CEO and board of directors", leadership: "CEO", structure: "CEO / HR manager", culture: "CEO and senior managers",
    hr: "HR manager", finance: "Finance manager", sales: "Sales manager", marketing: "Marketing manager", customer: "Sales manager / after-sales service",
    production: "Production and planning manager", quality: "Quality manager", inventory: "Warehouse lead / supply chain manager", procurement: "Purchasing and supply manager",
    maintenance: "Technical / maintenance manager", rnd: "Product engineering manager", bpm: "Systems and methods manager / process owners", it: "IT lead",
    data: "Data and reporting lead", ai: "Digital transformation lead", risk: "CEO / risk lead" };
  const IMPACT_W = { production: 1, sales: 1, finance: 1, inventory: 0.95, procurement: 0.9, quality: 0.9, leadership: 0.9, bpm: 0.9, data: 0.85 };
  const HORIZONS = ["Immediate", "30-day", "90-day", "180-day", "365-day"];

  const DOMAIN_GROUPS = [
    {id: "governance", name: "Governance and people", domains: ["strategy", "leadership", "structure", "culture", "hr"]},
    {id: "commercial", name: "Finance and market", domains: ["finance", "sales", "marketing", "customer"]},
    {id: "operations", name: "Operations and supply chain", domains: ["production", "quality", "inventory", "procurement", "maintenance", "rnd"]},
    {id: "digital", name: "Process, technology and risk", domains: ["bpm", "it", "data", "ai", "risk"]}
  ];
  const PHASES = {diagnosis: "Diagnostic review", pilot: "Pilot", rollout: "Full rollout", sustain: "Stabilize and monitor"};
  function accountableOwner(intake, activity, domain) {
    const lead = intake.role === "owner" ? "Business owner" : intake.role === "ceo" ? "CEO" : "Business decision-maker";
    const compact = intake.employees === "1-9" || (intake.employees === "10-49" && intake.units === "1-3");
    if (compact) return ["strategy", "leadership", "structure"].includes(domain)
      ? lead : lead + " with the person who currently does this work";
    return activity + " (subject to approval by the decision-maker and in line with the actual structure)";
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
      ? `${faN(dkN)} “Don't know” answer(s) were excluded from the observed average and not counted as valid coverage.`
      : `${faN(dkN)} “Don't know” answer(s) (they do not lower the score; they reduce confidence)`);
    const missN = applicableRows.filter(r => r.status === "missing").length;
    if (missN) reasons.push(`${faN(missN)} unanswered question(s)`);
    if (contradictions.length) { dci -= Math.min(32, contradictions.length * config.indices.DCI.contradictionPenalty); reasons.push(`${faN(contradictions.length)} possible inconsistency(ies) in the answers`); }
    const likertRaw = validRows.filter(r => typeof r.raw === "number" && r.id !== "SAL-02").map(r => r.raw);
    if (likertRaw.length >= 15) {
      const freq = {}; likertRaw.forEach(v => (freq[v] = (freq[v] || 0) + 1));
      if (Math.max(...Object.values(freq)) / likertRaw.length >= 0.9) { dci -= config.indices.DCI.straightLiningPenalty; reasons.push("Most answers were given the same rating"); }
    }
    const needIntake = ["industry", "employees", "productionType", "software"];
    if (needIntake.some(k => !intake[k])) { dci -= config.indices.DCI.missingIntakePenalty; reasons.push("Basic organization information is incomplete"); }
    reasons.push("Single-respondent assessment based on the respondent's own view");
    dci = clamp(dci);
    const confidence = { value: r0(dci), level: dci >= 75 ? "High" : dci >= 50 ? "Medium" : "Low", completeness: r0(completeness), reasons, contradictions };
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
    const maturity = lv ? { level: lv[2], name: lv[3], value: idx.OMI.value } : { level: null, name: "Insufficient data", value: null };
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
          ? `The “${lib.name}” area scores ${faN(D.exact)} out of 100 (${D.band}). The answers show signs of “${lib.symptoms.slice(0, 2).join("” and “")}”.`
          : `The average for “${lib.name}” is acceptable, but it contains at least one critical answer that should not be hidden in the average.`,
        hiddenCritical: !isProblem,
        severity: r0(sev), severityLabel: band(config.heatmapBands, 100 - sev),
        critical: D.critical.length > 0,
        frequency: "Unknown — needs data in the Deep assessment",
        impact: lib.symptoms.join(", "),
        evidence: low.slice(0, 3).map(r => ({ q: r.id, text: r.text, answer: r.label, score: r0(r.score) })),
        missingInfo: dr.filter(r => r.status === "dk").map(r => r.text),
        hypotheses: lib.hypotheses.slice(0, 4),
        hypothesisNote: "Root causes are hypotheses, not confirmed causes; validate them with data and conversations before acting.",
        confidence: r0(domainConf), confidenceLabel: domainConf >= 70 ? "High" : domainConf >= 45 ? "Medium" : "Low",
        solutions: lib.solutions, kpis: lib.kpis,
        validation: ["Review real data from the last three months related to this area", "Talk with the managers and staff involved", "Compare the documented procedure with actual practice"],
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
    const SPECIAL = { sales: "CRM / sales software", customer: "CRM", production: "APS / MES", inventory: "WMS (warehouse software)", procurement: "Purchasing software / MRP",
      quality: "QMS (quality management)", maintenance: "CMMS (maintenance management)", data: "BI / dashboards", rnd: "PDM/PLM (product data management)" };
    const ERP_T = {
      INSUFFICIENT: "Insufficient data to decide on ERP",
      CONDITIONAL: "The ERP decision is conditional; more evidence is needed",
      KEEP_ERP: "No need to replace the ERP is evident; making better use of the current ERP and fixing management and processes come first",
      ERP_FIX_FIRST: "Before any decision to replace it, review how the current ERP was implemented and is being used",
      NOT_NEEDED: "ERP is not necessary for now",
      SIMPLE_TOOLS: "Tools simpler than ERP appear to be sufficient",
      PREPARE_FIRST: "Fixing structure, processes and data must come first",
      SPECIALIZED: "Specialized software (such as CRM, WMS or MES) fits better than a full ERP",
      MODULAR: "A modular ERP with phased rollout is worth considering",
      INTEGRATED: "An integrated ERP is worth considering",
      ERP_BI: "ERP together with BI and automation is suitable",
      AGENTIC: "The organization can consider advanced agentic solutions"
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
    if (ENI != null) why.push(`The ERP necessity index is ${f(ENI)} (organizational complexity ${f(idx.ENI.complexity)}, severity of integration and information problems ${f(idx.ENI.pain)}).`);
    if (ERI != null) why.push(`The implementation readiness index is ${f(ERI)}${blockers.length ? " and there is a critical blocker" : ""}.`);
    if (hasERP) why.push(`The organization already has an ERP; its average usage score is ${f(erpUse)}. Replacing the software is not the default conclusion.`);
    if (code === "SPECIALIZED") why.push(`Software-addressable problems are concentrated mainly in ${problemSw.map(k => bank.domains[k].name).join(" and ")} and the integration pain between departments is not severe.`);
    if (mgmtAvg != null && mgmtAvg < 50) why.push(`The average of the management and process areas is ${f(mgmtAvg)}; part of the problems cannot be solved with software.`);
    const evidence = [];
    ["BPM-02", "ITS-01", "STC-02", "DAT-01", "SAL-01", "INV-01", "LEA-02", "BPM-01", "DAT-02"].forEach(id => { if (byId[id] && byId[id].status === "valid") evidence.push(`${byId[id].text} — answer: ${byId[id].label}`); });
    const missing = [];
    if (!intake.monthlyOrders || intake.monthlyOrders === "unknown") missing.push("Monthly transaction and order volume");
    missing.push("Cost of errors and rework (in money)", "Budget and schedule that can be allocated", "Switching cost and business case");
    rows.filter(r => r.status === "dk").slice(0, 4).forEach(r => missing.push(r.text));
    if (code === "CONDITIONAL") why.push("The range of possible results crosses the decision threshold, or the deciding factor is not yet clear.");
    const nextStep = {
      CONDITIONAL: "Review critical and inconsistent answers with process owners and documents; keep the purchase or implementation decision open until then.",
      INSUFFICIENT: "Complete the “Don't know” answers with help from department heads, or run the Deep assessment",
      KEEP_ERP: "Review how the current ERP is used, train users and fix processes that run outside the system",
      ERP_FIX_FIRST: "Diagnose the current ERP implementation (process coverage, data quality, training) before looking at alternatives",
      NOT_NEEDED: "Focus on process discipline and the simple tools you already have; revisit after the organization grows",
      SIMPLE_TOOLS: "Standardize files and use simple, targeted tools for specific problems",
      PREPARE_FIRST: "Document processes, clean up master data and secure real management support before choosing software",
      SPECIALIZED: "Evaluate specialized software for the problem areas, with the option to integrate later",
      MODULAR: "Define requirements and start with one or two priority modules",
      INTEGRATED: "Prepare a requirements document and compare several ERP vendors, independent of brand",
      ERP_BI: "Prepare a requirements document with emphasis on data and dashboards, and compare several vendors",
      AGENTIC: "Start with one controlled agent use case on reliable data, with human oversight"
    }[code];
    const alternativesText = {
      CONDITIONAL: ["Complete the evidence and revisit the decision"],
      INSUFFICIENT: ["Complete the information and repeat the assessment"], KEEP_ERP: ["Process improvement without changing software", "A complementary module or tool for specific gaps"],
      ERP_FIX_FIRST: ["Re-implement the current ERP", "Complementary tool", "If re-implementation fails: evaluate alternatives"],
      NOT_NEEDED: ["Current tools with more discipline", "Simple accounting or sales software"], SIMPLE_TOOLS: ["Standardized Excel", "Lightweight specialized software", "Process improvement"],
      PREPARE_FIRST: ["Process and structure consulting", "Master data project", "After preparation: modular ERP"],
      SPECIALIZED: ["Modular ERP", "Process improvement"], MODULAR: ["Integrated ERP", "Connected specialized software"], INTEGRATED: ["Phased modular ERP", "ERP with BI"],
      ERP_BI: ["Integrated ERP without advanced BI", "BI on current systems"], AGENTIC: ["ERP with BI", "Process automation without agents"]
    }[code];
    const erp = { code, title: ERP_T[code], why, evidence: evidence.slice(0, 6), alternatives: alternativesText, missing: missing.slice(0, 7), next: nextStep,
      necessity: ENI, readiness: ERI, ...(config.reliability ? {status: code === "INSUFFICIENT" ? "insufficient" : code === "CONDITIONAL" ? "conditional" : "preliminary"} : {}), hasERP, mgmtAvg: r0(mgmtAvg), opsAvg: r0(opsAvg) };

    /* technology alternatives (12) */
    const SU = { "Suitable": 85, "Worth considering": 60, "After preparation": 35, "Not suitable for now": 15, "Insufficient data": 0 };
    const alt = (name, s, reason) => ({ name, suitability: s, value: SU[s], reason });
    const isC = (...c) => c.includes(code);
    const alternatives = ["INSUFFICIENT", "CONDITIONAL"].includes(code) ? [] : [
      alt("Current tools", isC("NOT_NEEDED", "SIMPLE_TOOLS", "KEEP_ERP") ? "Suitable" : isC("SPECIALIZED", "PREPARE_FIRST") ? "Worth considering" : "Not suitable for now", "Based on ERP necessity and the state of current tools"),
      alt("Process improvement", (mgmtAvg != null && mgmtAvg < 60) || (dscore("bpm") != null && dscore("bpm") < 60) ? "Suitable" : "Worth considering", "A prerequisite for any software solution"),
      alt("Specialized software", isC("SPECIALIZED") ? "Suitable" : isC("SIMPLE_TOOLS", "MODULAR", "KEEP_ERP", "ERP_FIX_FIRST") ? "Worth considering" : isC("PREPARE_FIRST") ? "After preparation" : "Not suitable for now", "For problems concentrated in one or two areas"),
      alt("Modular ERP", isC("MODULAR") ? "Suitable" : isC("INTEGRATED", "ERP_BI", "SPECIALIZED") ? "Worth considering" : isC("PREPARE_FIRST") ? "After preparation" : "Not suitable for now", "Phased rollout with lower risk"),
      alt("Integrated ERP", isC("INTEGRATED", "ERP_BI", "AGENTIC") ? "Suitable" : isC("MODULAR") ? "Worth considering" : isC("PREPARE_FIRST") ? "After preparation" : "Not suitable for now", "For high complexity and fragmentation, with sufficient readiness"),
      alt("ERP with BI", isC("ERP_BI", "AGENTIC") ? "Suitable" : isC("INTEGRATED") ? "Worth considering" : "Not suitable for now", "When both analytical needs and data quality are at stake"),
      alt("Automation", !unreliable("ARI") && ARI != null && ARI >= 65 ? "Suitable" : ARI != null && ARI >= 45 ? "Worth considering" : "After preparation", "Depends on data quality and control rules"),
      alt("Agentic systems", isC("AGENTIC") ? "Worth considering" : ARI != null && ARI >= 50 ? "After preparation" : "Not suitable for now", "Only with reliable data, access limits and human approval")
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
    (intake.criticalNeeds || []).forEach(nid => addNeed(nid, config.fit.criticalNeedWeight, true, "your declaration"));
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
    const FIT_T = { REVIEW: "Suitable for an implementation review", PHASED: "Suitable for phased implementation", LIMITED: "Suitable for limited implementation", COMPLEMENT: "Needs a complementary solution",
      CONDITIONAL: "Functional coverage recorded; the implementation decision is conditional",
      PREPARE: "The organization needs preparation first", NO_FIT: "No fit at present", INSUFFICIENT: "Insufficient data" };
    let fitCode, fitNA = false; const fitNotes = [];
    const noSoftwareNeed = isC("NOT_NEEDED", "SIMPLE_TOOLS");
    if (!decisionOK) fitCode = "INSUFFICIENT";
    else if (!needs.length) { fitCode = "NO_FIT"; fitNA = true; fitNotes.push("No specific software need was identified in this assessment; a LignoX recommendation does not apply."); }
    else if (industry === "service" || industry === "trade") { fitCode = "NO_FIT"; fitNA = true; fitNotes.push("LignoX currently focuses on manufacturing organizations; other solutions fit this type of business better."); }
    else if (noSoftwareNeed && !uncoveredCritical.length && !(intake.criticalNeeds || []).length) { fitCode = "NO_FIT"; fitNA = true; fitNotes.push("No need for comprehensive software was identified at this time."); }
    else if (uncoveredCritical.length) {
      fitCode = coverage * 100 >= config.fit.complementMin ? "COMPLEMENT" : "NO_FIT";
      fitNotes.push(`A critical capability you need is not available or not verified in LignoX: ${uncoveredCritical.map(n => n.name).join(", ")}. Therefore a full LignoX implementation is not recommended.`);
    }
    else if (code === "PREPARE_FIRST" || (ERI != null && ERI < E.readinessLow)) fitCode = "PREPARE";
    else if (coverage * 100 >= config.fit.reviewMin && industry === "furniture" && ERI != null && ERI >= E.readinessGood && (mgmtAvg == null || mgmtAvg >= 50)) fitCode = "REVIEW";
    else if (coverage * 100 >= config.fit.phasedMin) fitCode = "PHASED";
    else if (coverage * 100 >= config.fit.limitedMin) fitCode = "LIMITED";
    else fitCode = "NO_FIT";
    if (fitCode !== "INSUFFICIENT" && industry && industry !== "furniture" && !["service", "trade"].includes(industry)) fitNotes.push("LignoX coverage for this industry is “worth considering” but not verified; a demo and a limited pilot are essential before deciding.");
    if (uncovered.length && !uncoveredCritical.length && fitCode !== "NO_FIT") fitNotes.push(`These needs require a complementary solution: ${uncovered.map(n => n.name).join(", ")}.`);
    if (code === "KEEP_ERP" && fitCode !== "NO_FIT" && fitCode !== "INSUFFICIENT") fitNotes.push("Because the current ERP works, LignoX can at best be considered as a complement for specific gaps, not as a replacement.");
    fitNotes.push("We recommend that you also evaluate other ERP vendors and specialized software.");
    if (config.reliability && ["CONDITIONAL", "INSUFFICIENT"].includes(code) && ["REVIEW", "PHASED", "LIMITED", "PREPARE"].includes(fitCode)) {
      fitCode = "CONDITIONAL";
      fitNotes.push("Functional coverage of the recorded needs can be reported; implementation readiness is not yet clear.");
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
      c.domains.push("ERP readiness and selection"); c.score += 60;
    }
    const consulting = Object.values(cons).map(c => Object.assign(c, { intensity: r0(clamp(c.score / Math.max(1, c.domains.length))) })).sort((a, b) => b.score - a.score);
    const referrals = findings.map(fd => bank.domains[fd.domain].referral).filter(Boolean);
    const solutionsDistribution = {}; findings.forEach(fd => fd.solutions.forEach(s => (solutionsDistribution[s.type] = (solutionsDistribution[s.type] || 0) + 1)));

    /* roadmap */
    const requiresEvidence = config.reliability && ["CONDITIONAL", "INSUFFICIENT"].includes(code);
    const roadmap = [];
    const targeted = config.version === "0.2.1";
    if (dci < 75 || requiresEvidence) roadmap.push({ title: "Validate the findings", desc: "Review real data and talk with department heads to confirm or reject the hypotheses", finding: "—", priority: "P0", horizon: "Immediate", type: "management", owner: "CEO", kpi: "Share of findings validated" });
    findings.forEach(fd => {
      const pr = fd.severity >= 75 && fd.critical ? "P0" : fd.severity >= 50 ? "P1" : fd.severity >= 30 ? "P2" : "P3";
      fd.solutions.forEach((s, i) => {
        if (requiresEvidence && s.type === "software") return;
        let h;
        if (["management", "structure"].includes(s.type)) h = fd.severity >= 75 && i === 0 ? 0 : 1;
        else if (s.type === "process") h = fd.severity >= 75 && i === 0 ? 1 : 2;
        else if (["training", "data", "infrastructure"].includes(s.type)) h = 2;
        else h = (ERI != null && ERI < E.readinessLow) || code === "PREPARE_FIRST" ? 4 : 3;
        roadmap.push({ title: s.text, desc: `In response to the finding “${fd.title}”`, finding: fd.id, priority: pr, horizon: HORIZONS[h], horizonIndex: h, type: s.type,
          owner: OWNERS[fd.domain], kpi: fd.kpis[0], prerequisites: s.type === "software" ? "Documented process and clean master data" : "—", risk: s.type === "software" ? "Implementation without preparation" : "Not carried out because of day-to-day workload" });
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
        action.owner = accountableOwner(intake, finding ? "Current process owner in " + finding.domainName : "Person responsible for collecting evidence", finding?.domain);
        action.stageLabel = PHASES[action.phase];
        const begin = phase === "pilot" && hasValidation ? 7 : 0;
        action.window = [begin, begin + duration];
        action.horizon = "Days " + action.window[0] + " to " + action.window[1];
        action.dependsOn = begin ? ["S-1"] : [];
        action.kpi = !finding ? "Share of findings validated" : phase === "diagnosis"
          ? "Share of items reviewed against the checklist" : "Acceptance rate of pilot samples";
        action.kpiSpec = phase === "diagnosis"
          ? {numerator: "Items reviewed and confirmed", denominator: "Items planned for review", unit: "percent", direction: "increase"}
          : {numerator: "Samples accepted against the pre-recorded criterion", denominator: "Pilot samples reviewed", unit: "percent", direction: "increase"};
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
        if (action.phase === "pilot") action.title = "Limited test: " + original;
        action.horizonIndex = action.window[1] <= 7 ? 0 : action.window[1] <= 30 ? 1 : 2;
      }
    }
    const statements = [];
    if (code === "NOT_NEEDED") statements.push("The organization does not need ERP at this time.");
    if (code === "SIMPLE_TOOLS") statements.push("Tools simpler than ERP fit the current situation better.");
    if (!requiresEvidence && !hasERP && ENI != null && ENI >= E.necessityLow && (ERI == null || ERI < E.readinessLow || blockers.length)) statements.push("The organization is not ready to implement ERP; preparation is needed first.");
    if (mgmtAvg != null && mgmtAvg < 50 && (opsAvg == null || mgmtAvg <= opsAvg + 5)) statements.push("A significant part of the organization's problems is managerial and will not be solved by software.");
    if (dscore("bpm") != null && dscore("bpm") < 50) statements.push("Some of the problems can be addressed by fixing and documenting processes.");
    if (code === "SPECIALIZED") statements.push("The organization needs specialized software for specific areas: " + problemSw.map(k => SPECIAL[k]).join(", ") + ".");
    if (["MODULAR", "INTEGRATED", "ERP_BI", "AGENTIC"].includes(code) && fitCode === "NO_FIT") statements.push("The organization needs ERP, but LignoX is not a suitable option for it at present.");
    if (fitCode === "COMPLEMENT" || (uncovered.length && fitCode !== "NO_FIT")) statements.push("The organization needs complementary solutions alongside any core software.");
    if (coverage != null && coverage >= 0.35 && coverage < 0.75 && !["NO_FIT", "INSUFFICIENT"].includes(fitCode)) statements.push("LignoX can cover part of the organization's issues.");
    if (fitCode === "PHASED") statements.push("LignoX could be an option for a phased implementation.");
    if (code === "KEEP_ERP") statements.push("Replacing the current ERP does not appear necessary; fixing management and processes comes first.");
    if (requiresEvidence) statements.push(ERP_T[code]);
    else if (!decisionOK) statements.push("There is not enough information to draw a conclusion; a further review is recommended.");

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
      if (!form.name || form.name.trim().length < 2) errors.name = "Enter your full name.";
      if (!form.org || form.org.trim().length < 2) errors.org = "Enter the organization name.";
    }
    if (consents.email && !validEmail(form.email)) errors.email = "A valid email is required to send the report.";
    else if (form.email && !validEmail(form.email)) errors.email = "The email format is not correct.";
    if (consents.contact && !validPhone(form.mobile)) errors.mobile = "To be contacted, a valid mobile number is required (Iranian or international with +).";
    else if (form.mobile && !validPhone(form.mobile)) errors.mobile = "The mobile number format is not correct.";
    if (form.orgPhone && !validPhone(form.orgPhone)) errors.orgPhone = "The phone number format is not correct.";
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
