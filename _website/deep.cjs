"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const routing = require("./industry-routing.cjs");
const { analyze, reviewScan } = require("./deep-analysis.cjs");
const { TextDecoder } = require("node:util");

const source = path.join(__dirname, "..", "assets", "v2", "360");
const engine = require(path.join(source, "engine.js"));
const bankFile = fs.readFileSync(path.join(source, "data", "question-bank.v1.json"));
const baselineBank = JSON.parse(new TextDecoder().decode(bankFile));
const registryFile = fs.readFileSync(path.join(source, "data", "capability-registry.v1.json"));
const registry = JSON.parse(new TextDecoder().decode(registryFile));
const model = crypto.createHash("sha256")
    .update(fs.readFileSync(__filename)).update(bankFile)
    .update(fs.readFileSync(path.join(source, "engine.js"))).update(registryFile)
    .update(fs.readFileSync(require.resolve("./deep-analysis.cjs"))).digest("hex");
const previousModels = ["27bf14703007dc0e3cabececfa432fbe1851c35df86258e6014d506babc44fa3",
    "bf7a60cb0cc7cb628e978dac7397bea47d343d17097f260a8ed3cb6f5a3b0621"];
const minimumCoverage = 0.5;
const criticalMax = 25;

function buildDeep({ intake, answers, scan, patches = {} }) {
    const bank = routing.routedBank(baselineBank, intake.productionType);
    const edits = Object.entries(patches).sort(([a],[b]) => a.localeCompare(b));
    function fingerprint(base) {
        const routed = routing.fingerprint(base, intake.productionType);
        return edits.length ? crypto.createHash("sha256").update(routed).update(JSON.stringify(edits)).digest("hex") : routed;
    }
    const version = fingerprint(model);
    const domainById = Object.fromEntries(Object.entries(bank.domains));
    const applicable = new Set(engine.scanQuestions(bank, intake, {}).map(q => q.category));
    const questions = bank.questions.filter(q => q.level === "deep" && applicable.has(q.category)
        && engine.condOk(q.conditionalLogic, intake, answers))
        .map(q => Object.hasOwn(patches, q.id) ? {...q, ...patches[q.id]} : q);
    const evidence = questions.map(q => {
        const normalized = engine.normalize(bank, q, answers[q.id]);
        return {
            id: q.id, domain: q.category, subdomain: q.subcategory, text: q.text,
            semanticRuleEligible: !Object.hasOwn(patches, q.id),
            status: normalized.status, value: normalized.score, weight: q.weight,
            answer: engine.answerLabel(bank, q, answers[q.id]),
            critical: q.criticality === "high" && normalized.status === "valid"
                && normalized.score <= criticalMax,
            symptoms: q.relatedSymptoms, actions: q.relatedSolutions, kpis: q.relatedKPIs,
            evidenceRequirement: q.evidenceRequirement
        };
    });
    const domainScores = bank.domainOrder.map(id => {
        const rows = evidence.filter(row => row.domain === id);
        const applicableRows = rows.filter(row => row.status !== "na");
        const valid = applicableRows.filter(row => row.status === "valid");
        const denominator = applicableRows.reduce((total, row) => total + row.weight, 0);
        const validWeight = valid.reduce((total, row) => total + row.weight, 0);
        const qualifying = valid.length >= 2 && validWeight / denominator >= minimumCoverage;
        return {
            id, name: domainById[id].name,
            value: qualifying ? Math.round(valid.reduce((total, row) => total + row.value * row.weight, 0) / validWeight) : null,
            valid: valid.length, applicable: applicableRows.length,
            coverage: denominator ? Math.round(100 * validWeight / denominator) : null,
            status: qualifying ? "ok" : denominator ? "insufficient" : "na",
            strengths: valid.filter(row => row.value >= 75).map(row => row.id),
            weaknesses: valid.filter(row => row.value < 50).map(row => row.id)
        };
    });
    const counts = Object.fromEntries(["valid", "dk", "missing", "na"].map(status =>
        [status, evidence.filter(row => row.status === status).length]));
    const relevantWeight = evidence.filter(row => row.status !== "na").reduce((sum, row) => sum + row.weight, 0);
    const validWeight = evidence.filter(row => row.status === "valid").reduce((sum, row) => sum + row.weight, 0);
    const evidenceSummary = {counts, weightedCoverage: relevantWeight ? Math.round(100 * validWeight / relevantWeight) : null,
        confidence: "self_report_only"};
    const analysis = analyze(evidence, intake);
    const decisionReview = reviewScan(scan, evidence, analysis.findings, registry, intake);
    const profileFields = routing.fields(bank.intake);
    const organization = Object.fromEntries(["industry", "employees", "productionType", "software", "branches", "role"]
        .filter(key => intake[key]).map(key => [key, profileFields[key].options.find(option => option[0] === intake[key])?.[1] || intake[key]]));
    const baselineMaturity = scan?.maturity?.value;
    const maturityGap = scan?.target?.source === "user" && baselineMaturity != null
        ? {actual: baselineMaturity, target: scan.target.score, remaining: Math.max(0, scan.target.score - baselineMaturity)} : null;
    const result = {
        schemaVersion: "deep-assessment-2", modelVersion: "0.2.1", model: version, bankVersion: bank.version,
        domainScores, radarGroups: engine.DOMAIN_GROUPS, evidence, evidenceSummary, organization, maturityGap, decisionReview, ...analysis,
        scanBaseline: {
            modelVersion: scan?.modelVersion ?? null, confidence: scan?.confidence ?? null,
            indices: scan?.indices ?? null, erp: scan?.erp ?? null,
            compatibility: scan?.fit ?? null, alternatives: scan?.alternatives ?? [],
            consulting: scan?.consulting ?? [],
            carriedEvidence: (scan?.rows || []).filter(row => row.status === "valid")
                .map(row => ({id: row.id, domain: row.domain, question: row.text,
                    answer: row.label, value: row.score}))
        },
        limitations: [
            "امتیازهای تخصصی بر پاسخ تک‌نفره و مجموعه اولیه سؤال‌ها استوارند.",
            "نتایج تخصصی مسیر تصمیم Scan را بازبینی می‌کنند. امتیاز تاریخی Scan با پرسش‌های غیرهم‌ارز بازنویسی نمی‌شود.",
            "پیامدها و علت‌ها فرضیه هستند و پیش از اقدام نیازمند بررسی شواهد مستقل‌اند."
        ]
    };
    return {
        model: version,
        previousModels: previousModels.map(fingerprint),
        questions: questions.map(q => ({
            id: q.id, domain: q.category, text: q.text, help: q.help,
            labels: bank.scales[q.scale].labels, answered: Object.hasOwn(answers, q.id)
        })),
        result
    };
}

if (require.main === module) {
    process.stdout.write(JSON.stringify(buildDeep(JSON.parse(fs.readFileSync(0, "utf8")))));
}
module.exports = { buildDeep };
