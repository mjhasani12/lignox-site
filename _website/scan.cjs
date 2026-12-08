"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const routing = require("./industry-routing.cjs");

const source = path.join(__dirname, "..", "assets", "v2", "360");
const enginePath = path.join(source, "engine.js");
const engine = require(enginePath);
const files = [
    "question-bank.v1.json",
    "capability-registry.v1.json",
    "model-config.v3.json"
].map(name => fs.readFileSync(path.join(source, "data", name)));
const [baselineBank, registry, config] = files.map(file => JSON.parse(file));
const snapshot = crypto.createHash("sha256");
for (const file of [fs.readFileSync(enginePath), ...files]) {
    snapshot.update(String(file.length) + ":").update(file);
}
const model = snapshot.digest("hex");

function evaluate({ intake, answers }) {
    const bank = routing.routedBank(baselineBank, intake.productionType);
    const questions = engine.scanQuestions(bank, intake, answers);
    const applicable = Object.fromEntries(questions
        .filter(question => Object.hasOwn(answers, question.id))
        .map(question => [question.id, answers[question.id]]));
    const result = engine.computeAll(bank, registry, config, intake, applicable);
    delete result.internal;
    return {
        model: routing.fingerprint(model, intake.productionType),
        previousModels: [
            "2db7d0933374ca2ac3753a680bcc3a608775b0220779867fcc8374bbe19ba48d",
            "d8176be662d9e423806fe877f53cea0c392baddeeacc978acda260ed9ead6c58"
        ].map(previous => routing.fingerprint(previous, intake.productionType)),
        fields: routing.fields(baselineBank.intake),
        questions: questions.map(q => ({
            id: q.id,
            category: q.category,
            question: q.question || q.text,
            help: q.help,
            answerType: q.answerType,
            scale: bank.scales[q.scale],
            allowNA: q.allowNA,
            answered: Object.hasOwn(applicable, q.id)
        })),
        result
    };
}

if (require.main === module) {
    const body = fs.readFileSync(0, "utf8");
    process.stdout.write(JSON.stringify(evaluate(JSON.parse(body))));
}

module.exports = { evaluate };
