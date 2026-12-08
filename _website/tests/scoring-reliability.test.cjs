"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { evaluate } = require("../scan.cjs");
const { buildDeep } = require("../deep.cjs");

const small = {industry: "furniture", employees: "1-9", branches: "1", units: "1-3",
    productionType: "mto", monthlyOrders: "lt50", software: "excel", role: "owner", targetLevel: "4"};
const large = {...small, employees: "1000+", branches: "4+", units: "8+", monthlyOrders: "2000+", role: "senior"};
function scanAnswers(intake, score = 4) {
    return Object.fromEntries(evaluate({intake, answers: {}}).questions.map(q => [q.id, {v: q.answerType === "choice" ? 1 : score}]));
}
const evaluateScan = (intake, answers) => evaluate({intake, answers}).result;
const deepScores = (intake, answers, scan) => buildDeep({intake, answers, scan}).result;
function deepAnswers(intake, scan) {
    return Object.fromEntries(buildDeep({intake, answers: {}, scan}).questions.map(q => [q.id, {v: 4}]));
}

test("complete high-readiness case preserves distinct necessity, readiness, and coverage", () => {
    const complete = scanAnswers(small, 5);
    const a = evaluateScan(small, complete);
    const b = evaluateScan(large, complete);
    assert.equal(a.modelVersion, "0.2.1");
    assert.equal(a.indices.ERI.value, 100);
    assert.equal(a.indices.ERI.reliability.status, "observed");
    assert.equal(a.indices.ERI.reliability.evidence.weightedCoverage, 100);
    assert.deepEqual(a.indices.ERI.reliability.range, {min: 100, max: 100});
    assert.ok(a.confidence.value < 100);
    assert.ok(b.indices.ENI.value > a.indices.ENI.value);
    assert.equal(a.indices.ERI.value, b.indices.ERI.value);
});

test("unknown management support keeps observed score but blocks decisions and shows cap sensitivity", () => {
    const high = {...scanAnswers(large, 5), "LEA-02": {dk: true}};
    const answer = evaluateScan(large, high);
    const eri = answer.indices.ERI;
    assert.equal(eri.value, 100);
    assert.equal(eri.reliability.status, "conditional");
    assert.equal(eri.reliability.evidence.unknown, 1);
    assert.equal(eri.reliability.unresolved[0].id, "LEA-02");
    assert.deepEqual(eri.reliability.range, {min: 39, max: 100});
    assert.deepEqual(eri.reliability.sensitivity, [{id: "LEA-02", atNormalizedMinimum: 39, atNormalizedMaximum: 100}]);
    assert.equal(answer.erp.code, "CONDITIONAL");
    assert.equal(answer.alternatives.length, 0);
    assert.ok(answer.roadmap.every(action => action.type !== "software"));
    assert.ok(answer.statements.includes(answer.erp.title));
    assert.equal(evaluateScan(large, {...high, "LEA-02": {v: 1}}).indices.ERI.value, 39);
});

test("N/A is excluded, missing and contradictory critical factors remain visible", () => {
    const high = scanAnswers(small, 5);
    const na = evaluateScan(small, {...high, "LEA-02": {na: true}}).indices.ERI;
    assert.equal(na.reliability.evidence.notApplicable, 1);
    assert.equal(na.reliability.evidence.unknown, 0);
    assert.equal(na.reliability.evidence.weightedCoverage, 100);
    assert.equal(na.reliability.unresolved[0].status, "na");
    assert.deepEqual(na.reliability.range, {min: 100, max: 100});
    assert.deepEqual(na.reliability.sensitivity, []);
    const incomplete = evaluateScan(small, {"ITS-01": {v: 5}});
    assert.equal(incomplete.indices.ERI.value, null);
    assert.ok(incomplete.indices.ERI.reliability.evidence.missing > 0);
    assert.equal(incomplete.erp.code, "INSUFFICIENT");
    const contradiction = evaluateScan(small, {...high, "DAT-01": {v: 5}, "DAT-02": {v: 1}});
    assert.ok(contradiction.confidence.contradictions.length);
    assert.equal(contradiction.indices.ERI.reliability.unresolved[0].status, "conflict");
    assert.equal(contradiction.erp.code, "CONDITIONAL");
});

test("Deep groups causes, evaluates related Scan dimensions and staggers dependencies", () => {
    const scan = evaluateScan(large, scanAnswers(large));
    const answers = {...deepAnswers(large, scan), "STC-D01": {v: 1}, "STC-D02": {v: 2},
        "DAT-D02": {v: 1}, "INV-D02": {v: 1}, "PRC-D01": {v: 1}, "SAL-D01": {v: 1}, "ITS-D01": {v: 1}};
    const deep = deepScores(large, answers, scan);
    const governance = deep.findings.find(item => item.id === "governance");
    assert.deepEqual(governance.supportingEvidence.map(item => item.id), ["STC-D01", "STC-D02"]);
    assert.equal(deep.findings.filter(item => item.id === "governance").length, 1);
    assert.equal(deep.findings.find(item => item.id === "access").priority, "P0");
    assert.equal(governance.economicImpact, null);
    assert.deepEqual(deep.scanBaseline.indices, scan.indices);
    assert.equal(deep.decisionReview.necessity.state, "review_required");
    assert.equal(deep.decisionReview.readiness.state, "review_required");
    assert.ok(deep.decisionReview.compatibility.areas.some(area => area.evidence.includes("INV-D02")));
    const byId = new Map(deep.roadmap.map(action => [action.id, action]));
    assert.ok(new Set(deep.roadmap.filter(a => a.window).map(a => a.window[1])).size >= 3);
    for (const action of deep.roadmap) {
        assert.ok(action.formula && action.deliverable && action.suggestedOwner);
        assert.equal(action.baseline, null);
        assert.equal(action.target, null);
        for (const dependency of action.dependsOn?.split("، ") || []) {
            if (action.window) assert.ok(byId.get(dependency).window[1] <= action.window[0]);
        }
    }
});

test("Deep changes findings, timing and ownership with evidence and size", () => {
    const base = evaluateScan(small, {...scanAnswers(small), "LEA-02": {dk: true}});
    const positive = deepAnswers(small, base);
    const quiet = deepScores(small, positive, base);
    assert.equal(quiet.findings.length, 0);
    assert.equal(quiet.decisionReview.readiness.state, "evidence_required");
    const a = deepScores(small, {...positive, "BPM-D03": {v: 2}, "DAT-D02": {dk: true}, "ITS-D02": {na: true}}, base);
    const b = deepScores(large, {...positive, "BPM-D03": {v: 2}}, base);
    assert.equal(a.evidenceSummary.counts.dk, 1);
    assert.equal(a.evidenceSummary.counts.na, 1);
    assert.ok(a.evidenceSummary.weightedCoverage < 100);
    assert.deepEqual(a.roadmap[0].window, b.roadmap[0].window);
    assert.notEqual(a.roadmap[0].suggestedOwner, b.roadmap[0].suggestedOwner);
    assert.ok(!a.findings.some(item => item.id === "data"));
    const historical = structuredClone(base);
    delete historical.indices.ERI.reliability;
    historical.modelVersion = "0.1.0";
    assert.equal(deepScores(small, positive, historical).decisionReview.readiness.state, "evidence_required");
});

test("a rewritten Deep prompt cannot trigger an old question-specific rule", () => {
    const result = buildDeep({intake: small, answers: {"DAT-D02": {v: 1}}, patches: {
        "DAT-D02": {text: "Another question with different semantics for the test.", weight: 2}}}).result;
    assert.ok(result.unrated.includes("DAT-D02"));
    assert.ok(!result.findings.some(item => item.id === "data"));
});

test("matched inputs isolate size from Scan readiness and from Deep action windows", () => {
    const fixed = {...small, units: "1-3", branches: "1", monthlyOrders: "lt50"};
    const responses = {...scanAnswers(fixed), "LEA-02": {dk: true}, "DAT-02": {v: 1}, "DAT-01": {v: 4}};
    const sizes = ["1-9", "10-49", "50-199", "1000+"];
    const results = sizes.map(employees => evaluateScan({...fixed, employees}, responses));
    const baseline = results[0];
    const answers = {...deepAnswers(fixed, baseline), "STC-D01": {v: 1}, "DAT-D02": {v: 1},
        "RND-D02": {v: 1}, "BPM-D03": {v: 1}, "RSK-D02": {v: 1}, "PRO-D02": {v: 1}};
    const deep = sizes.map((employees, i) => deepScores({...fixed, employees}, answers, results[i]));
    for (const [i, report] of results.entries()) {
        assert.equal(report.indices.ERI.value, baseline.indices.ERI.value);
        assert.equal(report.indices.ARI.value, baseline.indices.ARI.value);
        assert.deepEqual(report.roadmap.map(a => [a.phase, a.priority, a.window]),
            baseline.roadmap.map(a => [a.phase, a.priority, a.window]));
        assert.deepEqual(deep[i].roadmap.map(a => [a.id, a.phase, a.window, a.directionCode]),
            deep[0].roadmap.map(a => [a.id, a.phase, a.window, a.directionCode]));
    }
    assert.ok(results.at(-1).indices.ENI.value > baseline.indices.ENI.value);
    assert.ok(baseline.roadmap.some(a => a.priority !== "P0"));
    assert.ok(baseline.roadmap.every(a => a.owner.includes("مالک کسب‌وکار") && a.kpiSpec.direction === "increase"));
    assert.equal(new Set(baseline.radarGroups.flatMap(group => group.domains)).size, 20);
    const plan = deep[0];
    assert.deepEqual(new Set(plan.roadmap.map(action => action.phase)), new Set(["diagnosis", "pilot", "rollout", "sustain"]));
    assert.equal(plan.roadmap.find(action => action.findingId === "data").directionCode, "decrease");
    assert.equal(plan.roadmap.find(action => action.findingId === "engineering").directionCode, "increase");
    assert.ok(plan.roadmap.find(action => action.findingId === "data").formula.startsWith("صورت:"));
    for (const edge of plan.dependencyGraph.edges) {
        assert.equal(edge.status, "hypothesis");
        assert.ok(plan.dependencyGraph.nodes.some(node => node.id === edge.source));
        assert.ok(plan.dependencyGraph.nodes.some(node => node.id === edge.target));
    }
    const candidates = plan.decisionReview.compatibility.areas.flatMap(area => area.candidates);
    assert.ok(candidates.some(capability => capability.assessment === "registry_verified"));
    assert.ok(candidates.every(capability => capability.assessment));
});
