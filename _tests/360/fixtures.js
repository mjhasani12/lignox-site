// Scenario fixtures for LignoX 360 tests.
// spec.default / spec.domains = "health level" 1 (bad) … 5 (good); reverse questions are converted automatically.
// spec.q = RAW answer overrides (exactly what the respondent clicks: 1..5; for SAL-02 1..5 maps to the 5 bands).
"use strict";
function answerFor(q, spec) {
  if ((spec.dk || []).includes(q.id)) return { dk: true };
  if ((spec.na || []).includes(q.id)) return { na: true };
  let raw;
  if (spec.q && spec.q[q.id] != null) raw = spec.q[q.id];
  else {
    const h = spec.domains && spec.domains[q.category] != null ? spec.domains[q.category] : spec.default;
    raw = q.reverseScoring ? 6 - h : h;
  }
  if (q.answerType === "choice") return { v: raw - 1 };
  return { v: raw };
}
const factory = { industry: "furniture", businessType: "b2b", employees: "50-199", branches: "1", units: "4-7", productionType: "mto", monthlyOrders: "300-2000", role: "ceo", software: "excel", targetLevel: "3" };
const scenarios = {
  s1: { // small organisation, simple processes, limited problems
    intake: { industry: "furniture", businessType: "b2c", employees: "1-9", branches: "1", units: "1-3", productionType: "mto", monthlyOrders: "lt50", role: "owner", software: "excel", targetLevel: "3" },
    spec: { default: 4, domains: { marketing: 3, ai: 3 } } },
  s2: { // factory with serious production & inventory problems, no standard processes
    intake: Object.assign({}, factory),
    spec: { default: 3, domains: { production: 1, inventory: 1, procurement: 2, bpm: 1, data: 2, sales: 2 }, q: { "LEA-02": 4, "ITS-01": 1 } } },
  s3: { // has a suitable ERP, weak management
    intake: Object.assign({}, factory, { employees: "200-999", software: "erp" }),
    spec: { default: 4, domains: { strategy: 2, leadership: 1, structure: 2, culture: 2, bpm: 2 }, q: { "ERP-01": 4, "ERP-02": 4, "ERP-03": 2, "LEA-02": 3 } } },
  s4: { // critical need LignoX does not have (accounting)
    intake: Object.assign({}, factory, { criticalNeeds: ["accounting_finance", "production_planning"] }),
    spec: { default: 4, domains: { production: 2, inventory: 2, finance: 1 }, q: { "BPM-02": 4, "ITS-01": 2 } } },
  s5: { // needs match verified LignoX capabilities, organisation is ready
    intake: Object.assign({}, factory, { criticalNeeds: ["production_planning", "inventory_control"] }),
    spec: { default: 4, domains: { production: 2, inventory: 2, procurement: 2, sales: 2 },
            q: { "LEA-02": 5, "BPM-01": 4, "DAT-02": 4, "BPM-02": 4, "ITS-01": 2, "STC-02": 2, "DAT-01": 2 } } },
  s6: { // high consulting opportunity, low software opportunity (service company, management issues)
    intake: { industry: "service", businessType: "b2b", employees: "10-49", branches: "1", units: "4-7", productionType: "service", monthlyOrders: "50-300", role: "ceo", software: "accounting", targetLevel: "4" },
    spec: { default: 2, domains: { it: 3, data: 3, finance: 3 }, q: { "LEA-02": 4, "CUL-01": 4 } } },
  s7: { // software need + management need at the same time
    intake: Object.assign({}, factory, { units: "8+", criticalNeeds: ["production_planning"] }),
    spec: { default: 2, domains: { production: 1, inventory: 1, procurement: 2, sales: 2, it: 3, finance: 3, quality: 3, maintenance: 3, customer: 3, rnd: 3, marketing: 3 },
            q: { "LEA-02": 4, "BPM-01": 3, "DAT-02": 3, "CUL-01": 4, "ITS-02": 4, "STR-02": 2, "STC-01": 3, "HRM-01": 3 } } },
  s8: { // many "don't know" + contradictory answers
    intake: Object.assign({}, factory, { monthlyOrders: "unknown" }),
    spec: { default: 3, q: { "STR-01": 1, "STR-02": 5, "INV-01": 1, "INV-02": 5, "PRC-01": 5, "QUA-01": 1, "QUA-02": 5 },
            dk: ["LEA-02", "STC-01", "CUL-01", "CUL-02", "HRM-01", "HRM-02", "FIN-01", "FIN-02", "SAL-01", "SAL-02", "MKT-01", "MKT-02", "CUS-01", "CUS-02",
                 "PRO-01", "PRO-02", "MNT-01", "MNT-02", "RND-01", "RND-02", "BPM-01", "ITS-01", "ITS-02", "DAT-01", "DAT-02", "AIA-01", "AIA-02"] } },
};
module.exports = { answerFor, scenarios };
