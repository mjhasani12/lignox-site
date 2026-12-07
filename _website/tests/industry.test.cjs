"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { evaluate } = require("../scan.cjs");
const { buildDeep } = require("../deep.cjs");

const base = {industry:"furniture", employees:"50-199", productionType:"mto",
    software:"excel", role:"ceo", branches:"1", units:"4-7", monthlyOrders:"300-2000"};

for (const [label, profile, focus, deepFocus, excludesMachinery] of [
    ["made to order", "mto", "PRO-01", "PRO-D01", false],
    ["made to stock", "mts", "PRO-01", "PRO-D01", false],
    ["mixed", "mixed", "PRO-MX", "PRO-DMX", false],
    ["outsourced", "outsourced", "PRO-OS", "PRO-DOS", true],
    ["trading", "trade", "INV-01", "INV-D01", true],
    ["distribution", "distribution", "INV-DST", "INV-DDST", true],
    ["services", "service", "SAL-01", "SAL-D01", true],
]) {
    test("industrial routing: " + label, () => {
        const intake = {...base, productionType: profile};
        let answers = {};
        let scan;
        do {
            scan = evaluate({intake, answers});
            const next = scan.questions.find(q => !q.answered);
            if (!next) break;
            answers[next.id] = {v: next.answerType === "likert5" ? Object.keys(answers).length % 5 + 1 : 0};
        } while (true);
        assert.ok(scan.questions.some(q => q.id === focus));
        const deep = buildDeep({intake, answers: {}, scan: scan.result});
        assert.ok(deep.questions.some(q => q.id === deepFocus));
        assert.ok(deep.result.scanBaseline.carriedEvidence.length > 0);
        if (excludesMachinery) {
            assert.ok(!scan.questions.some(q => q.id === "MNT-01" || q.id === "PRO-01"));
            assert.ok(!deep.questions.some(q => q.id === "MNT-D01" || q.id === "PRO-D01"));
        }
        assert.ok(Object.values(scan.result.indices).every(item =>
            item.value === null || (item.value >= 0 && item.value <= 100)));
    });
}


test("intake advertises added routing profiles and separates their model identifiers", () => {
    const original = evaluate({intake: base, answers: {}});
    for (const profile of ["mixed", "outsourced", "distribution"]) {
        assert.ok(original.fields.productionType.options.some(([id]) => id === profile));
        const other = evaluate({intake: {...base, productionType: profile}, answers: {}});
        assert.notEqual(other.model, original.model);
    }
});
