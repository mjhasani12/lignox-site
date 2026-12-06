// LignoX 360 — validation scenarios (brief §45) + unit checks. Run:  node --test _tests/360/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..", "..");
const LX = require(path.join(ROOT, "assets/v2/360/engine.js"));
const bank = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/v2/360/data/question-bank.v1.json"), "utf8"));
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/v2/360/data/capability-registry.v1.json"), "utf8"));
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/v2/360/data/model-config.v1.json"), "utf8"));
const FIX = require("./fixtures.js");

/** Walk the questionnaire like a user would: answer each applicable question, re-evaluating follow-ups after each answer. */
function fill(intake, spec) {
  const answers = {};
  for (let guard = 0; guard < 200; guard++) {
    const qs = LX.scanQuestions(bank, intake, answers);
    const next = qs.find(q => !answers[q.id]);
    if (!next) break;
    answers[next.id] = FIX.answerFor(next, spec);
  }
  return answers;
}
const run = (s, opts) => { const answers = fill(s.intake, s.spec); return { answers, r: LX.computeAll(bank, registry, config, s.intake, answers, opts) }; };
const brief = r => `ERP=${r.erp.code} FIT=${r.fit.code} ENI=${r.indices.ENI.value} ERI=${r.indices.ERI.value} LFI=${r.indices.LFI.value} DCI=${r.confidence.value} lead=${r.internal.leadClass} SOS=${r.internal.SOS} COS=${r.internal.COS}`;
const LOG = [];
test.after(() => fs.writeFileSync(path.join(__dirname, "last-run.json"), JSON.stringify(LOG, null, 1)));

/* ---------- unit checks ---------- */
test("normalization ((a-1)/4)*100 and reverse scoring", () => {
  const q = bank.questions.find(x => x.id === "STR-01"), rq = bank.questions.find(x => x.id === "BPM-02");
  assert.equal(LX.normalize(bank, q, { v: 1 }).score, 0);
  assert.equal(LX.normalize(bank, q, { v: 3 }).score, 50);
  assert.equal(LX.normalize(bank, q, { v: 5 }).score, 100);
  assert.equal(LX.normalize(bank, rq, { v: 5 }).score, 0, "reverse: 5 -> 0");
  assert.equal(LX.normalize(bank, rq, { v: 2 }).score, 75, "reverse: 2 -> 75");
});
test("«نمی‌دانم» lowers confidence, not score; «نامرتبط» is excluded", () => {
  const s = FIX.scenarios.s5;
  const base = run(s).r;
  const answers = fill(s.intake, s.spec);
  const a2 = Object.assign({}, answers, { "PRC-02": { dk: true } });
  const r2 = LX.computeAll(bank, registry, config, s.intake, a2);
  assert.ok(r2.confidence.value < base.confidence.value, "DCI must drop");
  const keep = base.domains.procurement.exact, only = LX.normalize(bank, bank.questions.find(q => q.id === "PRC-01"), answers["PRC-01"]).score;
  assert.equal(r2.domains.procurement.exact, only, "dk excluded from domain mean (not treated as 0)");
  assert.notEqual(keep, 0);
  const a3 = Object.assign({}, answers, { "MKT-01": { na: true }, "MKT-02": { na: true } });
  const r3 = LX.computeAll(bank, registry, config, s.intake, a3);
  assert.equal(r3.domains.marketing.status, "na", "all-NA domain is excluded");
  assert.ok(r3.confidence.value >= base.confidence.value - 0.5, "NA does not reduce confidence");
});
test("conditional skips: service org gets no production / maintenance questions; ERP follow-ups only with ERP", () => {
  const qs = LX.scanQuestions(bank, { productionType: "service", software: "excel" }, {});
  assert.ok(!qs.some(q => q.category === "production" || q.category === "maintenance"));
  assert.ok(!qs.some(q => q.id.startsWith("ERP-")));
  const qe = LX.scanQuestions(bank, { productionType: "mto", software: "erp" }, {});
  assert.ok(qe.some(q => q.id === "ERP-01"));
  const base = LX.scanQuestions(bank, { productionType: "mto", software: "excel" }, {});
  assert.equal(base.filter(q => q.level === "scan").length, 40, "Scan = 40 core questions for a manufacturer");
  const weakInv = LX.scanQuestions(bank, { productionType: "mto" }, { "INV-01": { v: 1 } });
  assert.ok(weakInv.some(q => q.id === "INV-03"), "weak inventory triggers follow-ups");
});
test("insufficient data shows «اطلاعات ناکافی» instead of a number", () => {
  const r = LX.computeAll(bank, registry, config, { industry: "furniture" }, { "STR-01": { v: 3 } });
  assert.equal(r.indices.OHI.value, null); assert.equal(r.indices.OHI.status, "insufficient");
  assert.equal(r.erp.code, "INSUFFICIENT"); assert.equal(r.fit.code, "INSUFFICIENT");
});
test("Planned / Unverified capabilities never count as coverage", () => {
  const s = JSON.parse(JSON.stringify(FIX.scenarios.s5)); s.intake.criticalNeeds = ["design_3d", "quality_mgmt"];
  const { r } = run(s);
  const n = r.fit.needs.filter(x => ["design_3d", "quality_mgmt"].includes(x.id));
  assert.equal(n.length, 2); n.forEach(x => assert.equal(x.coverage, 0));
  assert.ok(!["REVIEW", "PHASED"].includes(r.fit.code));
});

/* ---------- §45 scenarios ---------- */
test("S1 small simple organisation → ERP not necessary", () => {
  const { r } = run(FIX.scenarios.s1); LOG.push(["S1", brief(r)]);
  assert.ok(["NOT_NEEDED", "SIMPLE_TOOLS"].includes(r.erp.code), brief(r));
  assert.ok(r.statements.some(s => s.includes("ERP نیاز ندارد") || s.includes("ابزارهای ساده‌تر")));
});
test("S2 factory with serious production/inventory issues, no standard processes → possible ERP need + preparation + consulting", () => {
  const { r } = run(FIX.scenarios.s2); LOG.push(["S2", brief(r)]);
  assert.equal(r.erp.code, "PREPARE_FIRST", brief(r));
  assert.ok(r.indices.ENI.value >= 50, "necessity should be material");
  assert.equal(r.fit.code, "PREPARE");
  assert.ok(r.consulting.some(c => c.key === "production") && r.consulting.some(c => c.key === "process"));
  assert.ok(r.statements.some(s => s.includes("آماده نیست")));
});
test("S3 suitable ERP in place but weak management → fix management/process, no forced ERP replacement", () => {
  const { r } = run(FIX.scenarios.s3); LOG.push(["S3", brief(r)]);
  assert.equal(r.erp.code, "KEEP_ERP", brief(r));
  assert.ok(r.statements.some(s => s.includes("مدیریتی")));
  assert.ok(!["REVIEW"].includes(r.fit.code));
});
test("S4 critical need LignoX lacks → no full LignoX recommendation", () => {
  const { r } = run(FIX.scenarios.s4); LOG.push(["S4", brief(r)]);
  assert.ok(["COMPLEMENT", "NO_FIT"].includes(r.fit.code), brief(r));
  assert.ok(r.fit.uncoveredCritical.includes("حسابداری و مالی"));
});
test("S5 needs matching verified LignoX capabilities → proportional deployment review", () => {
  const { r } = run(FIX.scenarios.s5); LOG.push(["S5", brief(r)]);
  assert.ok(["REVIEW", "PHASED"].includes(r.fit.code), brief(r));
  assert.ok(r.indices.LFI.value >= 60);
});
test("S6 high consulting / low software opportunity → Consulting Lead", () => {
  const { r } = run(FIX.scenarios.s6); LOG.push(["S6", brief(r)]);
  assert.equal(r.internal.leadClass, "Consulting Lead", brief(r));
});
test("S7 simultaneous software and management needs → Hybrid Lead", () => {
  const { r } = run(FIX.scenarios.s7); LOG.push(["S7", brief(r)]);
  assert.equal(r.internal.leadClass, "Hybrid Lead", brief(r));
});
test("S8 insufficient or contradictory answers → lower confidence + request further review", () => {
  const { r } = run(FIX.scenarios.s8); LOG.push(["S8", brief(r) + " contradictions=" + r.confidence.contradictions.length]);
  assert.ok(r.confidence.value < 40, brief(r));
  assert.ok(r.confidence.contradictions.length >= 2);
  assert.equal(r.erp.code, "INSUFFICIENT");
  assert.ok(r.statements.some(s => s.includes("بررسی تکمیلی")));
});
test("S9 report without contact consent → no data sent for consulting follow-up", async () => {
  const { r } = run(FIX.scenarios.s5);
  const form = { name: "کاربر آزمون", org: "سازمان آزمون", email: "test@example.com" };
  const consents = { email: true, contact: false };
  assert.deepEqual(LX.validateLead(form, consents), {}, "mobile not required without contact consent");
  const p = LX.buildLeadPayload(r, FIX.scenarios.s5.intake, form, consents, { assessmentId: "T-9" });
  assert.equal(p.notifyFounder, false); assert.equal(p.internal, undefined); assert.equal(p.mobile, undefined); assert.equal(p.intake, undefined);
  assert.equal((await LX.submitLead(p, {})).status, "not_configured", "static site: nothing is pretended to be sent");
  let sentBody = null;
  const ok = await LX.submitLead(p, { endpoint: "https://api.example", fetchImpl: async (u, o) => { sentBody = JSON.parse(o.body); return { ok: true }; } });
  assert.equal(ok.status, "sent"); assert.equal(sentBody.notifyFounder, false); assert.equal(sentBody.internal, undefined);
  const none = LX.buildLeadPayload(r, {}, {}, { email: false, contact: false }, {});
  assert.equal((await LX.submitLead(none, { endpoint: "https://api.example" })).status, "nothing_to_send");
  LOG.push(["S9", "payload without contact fields; notifyFounder=false; not_configured when no endpoint"]);
});
test("S10 contact consent + email service down → lead kept safely, PDF still available, retry works", async () => {
  const { r } = run(FIX.scenarios.s7);
  const store = new Map(); const storage = { setItem: (k, v) => store.set(k, v), getItem: k => store.get(k) || null, removeItem: k => store.delete(k) };
  const form = { name: "کاربر آزمون", org: "کارخانه آزمون", email: "a@b.co", mobile: "۰۹۱۲۱۲۳۴۵۶۷", position: "مدیر تولید" };
  const consents = { email: true, contact: true };
  assert.deepEqual(LX.validateLead(form, consents), {});
  const p = LX.buildLeadPayload(r, FIX.scenarios.s7.intake, form, consents, { assessmentId: "T-10" });
  assert.equal(p.notifyFounder, true); assert.ok(p.internal); assert.equal(p.mobile, "09121234567");
  const down = await LX.submitLead(p, { endpoint: "https://api.example", storage, fetchImpl: async () => { throw new Error("SMTP/API unavailable"); } });
  assert.equal(down.status, "failed"); assert.equal(down.queued, true); assert.ok(store.get("lx360.pendingLead"));
  assert.ok(r.findings.length && r.indices.OHI.value != null, "results (and therefore the print/PDF report) remain available");
  const retry = await LX.submitLead(JSON.parse(store.get("lx360.pendingLead")).payload, { endpoint: "https://api.example", storage, fetchImpl: async () => ({ ok: true }) });
  assert.equal(retry.status, "sent"); assert.equal(store.get("lx360.pendingLead"), undefined);
  LOG.push(["S10", "failed→queued in storage; results/PDF available; retry→sent; queue cleared"]);
});
test("phone & email validation (Iran + international)", () => {
  ["09121234567", "+989121234567", "۰۹۱۲۱۲۳۴۵۶۷", "+4915112345678"].forEach(p => assert.ok(LX.validPhone(p), p));
  ["12345", "0912", "abc"].forEach(p => assert.ok(!LX.validPhone(p), p));
  assert.ok(LX.validEmail("a@b.ir")); assert.ok(!LX.validEmail("a@b"));
});
