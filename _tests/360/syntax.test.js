"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), { execFileSync } = require("child_process"), path = require("path"), fs = require("fs");
const R = path.join(__dirname, "..", "..");
test("all site JS parses", () => {
  for (const f of ["assets/v2/360/engine.js", "assets/v2/360/charts.js", "assets/v2/360/app.js", "assets/v2/360/report.js", "assets/v2/nav.js", "assets/v2/config.js"]) execFileSync(process.execPath, ["--check", path.join(R, f)]);
});
test("data JSON valid + Scan has 20 domains × 2 core questions", () => {
  const b = JSON.parse(fs.readFileSync(path.join(R, "assets/v2/360/data/question-bank.v1.json")));
  assert.equal(b.domainOrder.length, 20);
  b.domainOrder.forEach(d => assert.equal(b.questions.filter(q => q.category === d && q.level === "scan").length, 2, d));
  const req = ["id", "version", "category", "subcategory", "text", "answerType", "weight", "scoring", "reverseScoring", "industryApplicability", "roleApplicability", "orgSize", "conditionalLogic", "evidenceRequirement", "relatedSymptoms", "relatedRisks", "relatedKPIs", "relatedSolutions", "criticality", "followUpQuestions"];
  b.questions.forEach(q => req.forEach(k => assert.ok(k in q, q.id + " missing " + k)));
  JSON.parse(fs.readFileSync(path.join(R, "assets/v2/360/data/capability-registry.v1.json")));
  JSON.parse(fs.readFileSync(path.join(R, "assets/v2/360/data/model-config.v1.json")));
});
