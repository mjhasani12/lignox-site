"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const routing = require("./industry-routing.cjs");
const { TextDecoder } = require("node:util");

const source = path.join(__dirname, "..", "assets", "v2", "360");
const engine = require(path.join(source, "engine.js"));
const bankFile = fs.readFileSync(path.join(source, "data", "question-bank.v1.json"));
const baselineBank = JSON.parse(new TextDecoder().decode(bankFile));
const model = crypto.createHash("sha256")
    .update(fs.readFileSync(__filename)).update(bankFile)
    .update(fs.readFileSync(path.join(source, "engine.js"))).digest("hex");
const minimumCoverage = 0.5;
const criticalMax = 25;
const horizons = [30, 90, 180, 365];
const titles = ["فوری تا ۳۰ روز", "تا ۹۰ روز", "تا ۱۸۰ روز", "تا ۳۶۵ روز"];

function buildDeep({ intake, answers, scan, patches = {} }) {
    const bank = routing.routedBank(baselineBank, intake.productionType);
    const baseVersion = routing.fingerprint(model, intake.productionType);
    const edits = Object.entries(patches).sort(([a],[b]) => a.localeCompare(b));
    const version = edits.length ? crypto.createHash("sha256").update(baseVersion).update(JSON.stringify(edits)).digest("hex") : baseVersion;
    const domainById = Object.fromEntries(Object.entries(bank.domains));
    const applicable = new Set(engine.scanQuestions(bank, intake, {}).map(q => q.category));
    const questions = bank.questions.filter(q => q.level === "deep" && applicable.has(q.category)
        && engine.condOk(q.conditionalLogic, intake, answers))
        .map(q => Object.hasOwn(patches, q.id) ? {...q, ...patches[q.id]} : q);
    const evidence = questions.map(q => {
        const normalized = engine.normalize(bank, q, answers[q.id]);
        return {
            id: q.id, domain: q.category, subdomain: q.subcategory, text: q.text,
            status: normalized.status, value: normalized.score, weight: q.weight,
            answer: engine.answerLabel(bank, q, answers[q.id]),
            critical: q.criticality === "high" && normalized.status === "valid"
                && normalized.score <= criticalMax,
            symptoms: q.relatedSymptoms, actions: q.relatedSolutions, kpis: q.relatedKPIs,
            evidenceRequirement: q.evidenceRequirement
        };
    });
    const findings = evidence
        .filter(row => row.critical || (row.status === "valid" && row.value < 50))
        .sort((a, b) => Number(b.critical) - Number(a.critical) || a.value - b.value)
        .map(row => {
            const domain = domainById[row.domain];
            return {
                id: row.id, domain: row.domain, title: domain.name + " · " + row.subdomain,
                severity: 100 - row.value, critical: row.critical,
                observed: {question: row.text, response: row.answer, score: row.value},
                potentialEffects: row.symptoms,
                hypotheses: domain.hypotheses.slice(0, 3),
                validation: [
                    "پاسخ را با مسئول فرایند و داده عملیاتی مقایسه کنید.",
                    "نمونه‌ای از موارد واقعی را بررسی و شواهد رد یا تأیید فرضیه را ثبت کنید."
                ]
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
    const scanActions = new Map((scan?.roadmap || []).map(action => [action.title, action]));
    const actions = new Set();
    const roadmap = [];
    for (const finding of findings) {
        const row = evidence.find(item => item.id === finding.id);
        const title = row.actions[0];
        if (!title || actions.has(title)) continue;
        actions.add(title);
        const index = finding.critical || finding.severity >= 75 ? 0 : finding.severity >= 60 ? 1 : 2;
        const previous = scanActions.get(title);
        roadmap.push({
            id: "D" + (roadmap.length + 1), findingId: finding.id, title,
            window: [index === 0 ? 0 : horizons[index - 1], horizons[index]],
            horizon: titles[index], suggestedOwner: previous?.owner || "مسئول حوزه " + domainById[row.domain].name,
            dependsOn: previous?.prerequisites === "—" ? null : previous?.prerequisites || "تأیید فرضیه و تعیین خط مبنا",
            kpi: row.kpis[0] || null,
            successCriterion: "خط مبنا و هدف با مسئول حوزه ثبت و نتیجه دوره با هدف مصوب مقایسه شود."
        });
    }
    const result = {
        schemaVersion: "deep-assessment-1", model: version, bankVersion: bank.version,
        domainScores, evidence, findings, roadmap,
        scanBaseline: {
            modelVersion: scan?.modelVersion ?? null,
            indices: scan?.indices ?? null, erp: scan?.erp ?? null,
            compatibility: scan?.fit ?? null, alternatives: scan?.alternatives ?? [],
            consulting: scan?.consulting ?? [],
            carriedEvidence: (scan?.rows || []).filter(row => row.status === "valid")
                .map(row => ({id: row.id, domain: row.domain, question: row.text,
                    answer: row.label, value: row.score}))
        },
        limitations: [
            "امتیازهای تخصصی بر پاسخ تک‌نفره و مجموعه اولیه سؤال‌ها استوارند.",
            "نیاز و آمادگی ERP و پوشش محصول از نسخه ثبت‌شده Scan گزارش می‌شوند و با Deep ادغام عددی نشده‌اند.",
            "پیامدها و علت‌ها فرضیه هستند و پیش از اقدام نیازمند بررسی شواهد مستقل‌اند."
        ]
    };
    return {
        model: version,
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
