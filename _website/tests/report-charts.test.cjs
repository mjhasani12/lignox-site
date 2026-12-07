"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const file = path.join(__dirname, "../ui/report-charts.js");
const source = fs.readFileSync(file, "utf8");

function render(data) {
    const options = [];
    function element() {
        return {append() {}, style: {}, isConnected: true};
    }
    const context = {
        window: {},
        document: {createElement: element},
        echarts: {init: () => ({setOption: option => options.push(option), dispose() {}})},
        ResizeObserver: class {observe() {} disconnect() {}}
    };
    vm.runInNewContext(source, context);
    const dispose = context.window.renderReportCharts(element(), data);
    dispose();
    return options;
}

const noEvidence = {
    domainScores: [{id: "a", name: "A", value: null}],
    erpMatrix: {necessity: null, readiness: 55},
    erpThresholds: {necessity: [35, 60], readiness: [40, 55]},
    timeline: [], gap: null
};

test("suppresses charts without paired or measured data", () => {
    assert.equal(render(noEvidence).length, 0);
});

test("binds radar, heatmap, ERP, timeline and declared gap to contract values", () => {
    const series = render({
        ...noEvidence,
        domainScores: [0, 40, 90, null].map((value, i) => ({id: i, name: "Domain " + i, value})),
        erpMatrix: {necessity: 0, readiness: 48},
        timeline: [{id: "A01", name: "Action", window: [30, 90]}],
        gap: {actual: 42, target: 60}
    }).map(option => option.series);
    assert.deepEqual(JSON.parse(JSON.stringify(series.map(s => s[0].type))),
        ["radar", "heatmap", "scatter", "bar", "bar"]);
    assert.equal(series[0][0].data[0].value.length, 3);
    assert.equal(series[1][0].data[0][2], 0);
    assert.equal(series[2][0].data[0][1], 48);
    assert.equal(series[3][1].data[0], 60);
    assert.equal(series[4][0].data[1], 60);
});
