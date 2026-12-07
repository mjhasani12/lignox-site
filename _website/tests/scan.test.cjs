"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const engine = require("../../assets/v2/360/engine.js");
const bank = require("../../assets/v2/360/data/question-bank.v1.json");
const registry = require("../../assets/v2/360/data/capability-registry.v1.json");
const config = require("../../assets/v2/360/data/model-config.v1.json");
const { scenarios, answerFor } = require("../../_tests/360/fixtures.js");
const { evaluate } = require("../scan.cjs");

for (const [name, { intake, spec }] of Object.entries(scenarios)) {
    test("server Scan preserves " + name, () => {
        const answers = {};
        for (let i = 0; i < bank.questions.length; i++) {
            const next = engine.scanQuestions(bank, intake, answers).find(q => !answers[q.id]);
            if (!next) break;
            answers[next.id] = answerFor(next, spec);
        }
        const { internal, ...expected } = engine.computeAll(bank, registry, config, intake, answers);
        const actual = evaluate({ intake, answers });
        assert.deepEqual(actual.result, expected);
        assert.match(actual.model, /^[0-9a-f]{64}$/);
        assert.ok(actual.questions.every(q => q.question && q.answered));
    });
}
