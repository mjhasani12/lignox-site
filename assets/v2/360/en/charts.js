/* LignoX 360 — chart options (Apache ECharts) + accessible table fallbacks.
   Every series is built ONLY from the result object of the respondent's own answers. */
(function (root) {
  "use strict";
  const C = { blue: "#9a6a2a", blue2: "#be9055", cyan: "#6e6e73", gold: "#be9055", goldL: "#e2c9a3", ink: "#0d0607", muted: "#6e6e73", line: "rgba(13,6,7,.12)", light: "#efe9e1", sky: "#d9bf98", brown: "#0d0607" };
  const FONT = "system-ui, -apple-system, \"Segoe UI\", Roboto, Arial, sans-serif";
  const fa = n => (n == null ? "—" : Number(n).toLocaleString("en-US"));
  const base = () => ({ textStyle: { fontFamily: FONT, color: C.ink }, animation: false, tooltip: { textStyle: { fontFamily: FONT }, confine: true },
    toolbox: { right: 6, top: 0, feature: { saveAsImage: { title: "Save image", pixelRatio: 2, name: "LignoX-360-chart" } } } });
  const BANDCOL = [[20, "#0d0607"], [40, "#9a6a2a"], [60, "#be9055"], [80, "#d9bf98"], [101, "#efe3d0"]];
  const bandInk = v => (v != null && v < 40 ? "#fff" : "#0d0607");
  const bandColor = v => (v == null ? "#e4e4e6" : BANDCOL.find(([hi]) => v < hi)[1]);
  const short = s => (s.length > 14 ? s.slice(0, 13) + "…" : s);
  // English labels are longer than Persian ones: wrap radar names on word boundaries instead of cutting them
  const wrap = (s, n) => { const out = []; let line = ""; String(s).split(/\s+/).forEach(w => { if (line && (line + " " + w).length > n) { out.push(line); line = w; } else line = line ? line + " " + w : w; }); if (line) out.push(line); return out.join("\n"); };

  function domainsOk(r) { return Object.values(r.domains).filter(d => d.status === "ok"); }

  const opts = {
    radar(r, compact, group) {
      const ds = domainsOk(r).filter(domain => !group || group.domains.includes(domain.id)); if (ds.length < 3) return null;
      return Object.assign(base(), {
        legend: { bottom: 0, data: ["Current state", "Selected target"], textStyle: { fontFamily: FONT } },
        radar: { indicator: ds.map(d => ({ name: wrap(d.name, compact ? 12 : 16), max: 100 })), radius: compact ? "58%" : "64%", center: ["50%", "50%"],
          axisName: { color: C.muted, fontFamily: FONT, fontSize: compact ? 9 : 10.5 }, nameGap: 6, splitArea: { areaStyle: { color: ["#fff", "#faf7f2"] } }, splitLine: { lineStyle: { color: C.line } }, axisLine: { lineStyle: { color: C.line } } },
        series: [{ type: "radar", data: [
          { name: "Current state", value: ds.map(d => d.score), areaStyle: { color: "rgba(154,106,42,.18)" }, lineStyle: { color: C.blue, width: 2 }, itemStyle: { color: C.blue }, symbolSize: 4 },
          ...(!group || r.target.source === "user" ? [{ name: "Selected target", value: ds.map(() => r.target.score), lineStyle: { color: C.muted, type: "dashed", width: 1.6 }, itemStyle: { color: C.muted }, symbol: "none" }] : [])] }]
      });
    },
    heatmap(r, compact) {
      const dims = [["define", "Definition and documentation"], ["measure", "Measurement"], ["execute", "Execution and coordination"], ["improve", "Improvement and learning"]];
      const ds = Object.values(r.domains).filter(d => d.status !== "na"); if (!ds.length) return null;
      const data = []; ds.forEach((d, y) => dims.forEach(([k], x) => { const v = d.dims[k]; data.push({ value: [x, y, v == null ? "-" : Math.round(v)], label: { color: bandInk(v == null ? null : Math.round(v)) } }); }));
      return Object.assign(base(), {
        grid: { left: 6, right: 16, top: 34, bottom: 60, containLabel: true },
        xAxis: { type: "category", data: ["Define", "Measure", "Execute", "Improve"], position: "top", axisLabel: { fontFamily: FONT, fontSize: compact ? 9 : 11, color: C.muted, interval: 0 }, splitArea: { show: true } },
        yAxis: { type: "category", data: ds.map(d => d.name), inverse: true, axisLabel: { fontFamily: FONT, fontSize: compact ? 9.5 : 11, color: C.ink } },
        visualMap: { type: "piecewise", orient: "horizontal", left: "center", bottom: 0, textStyle: { fontFamily: FONT, fontSize: 10 },
          pieces: [{ min: 0, max: 19.99, label: "Critical", color: BANDCOL[0][1] }, { min: 20, max: 39.99, label: "Weak", color: BANDCOL[1][1] }, { min: 40, max: 59.99, label: "Needs improvement", color: BANDCOL[2][1] },
            { min: 60, max: 79.99, label: "Good", color: BANDCOL[3][1] }, { min: 80, max: 100, label: "Mature", color: BANDCOL[4][1] }] },
        tooltip: { formatter: p => `${ds[p.value[1]].name} — ${dims[p.value[0]][1]}: ${p.value[2] === "-" ? "No data" : fa(p.value[2])}` },
        series: [{ type: "heatmap", data, label: { show: true, fontFamily: FONT, fontSize: compact ? 9 : 10, color: "#0d0607", formatter: p => (p.value[2] === "-" ? "—" : fa(p.value[2])) },
          itemStyle: { borderColor: "#fff", borderWidth: 2 }, emphasis: { itemStyle: { borderColor: C.ink } } }]
      });
    },
    gap(r, compact) {
      const ds = domainsOk(r).map(d => ({ name: d.name, gap: Math.max(0, r.target.score - d.score), score: d.score })).sort((a, b) => a.gap - b.gap);
      if (!ds.length) return null;
      return Object.assign(base(), {
        grid: { left: 6, right: 40, top: 20, bottom: 24, containLabel: true },
        xAxis: { type: "value", max: 100, axisLabel: { fontFamily: FONT, formatter: v => fa(v) }, splitLine: { lineStyle: { color: C.line } } },
        yAxis: { type: "category", data: ds.map(d => d.name), axisLabel: { fontFamily: FONT, fontSize: compact ? 9.5 : 11 } },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: p => `${p[0].name}<br/>Current state: ${fa(ds[p[0].dataIndex].score)}<br/>Target: ${fa(r.target.score)}<br/>Gap: ${fa(ds[p[0].dataIndex].gap)}` },
        series: [{ type: "bar", data: ds.map(d => ({ value: d.gap, itemStyle: { color: d.gap >= 40 ? "#9a6a2a" : d.gap >= 20 ? "#be9055" : "#e2c9a3", borderRadius: [0, 4, 4, 0] } })), barWidth: compact ? 8 : 12,
          label: { show: true, position: "right", fontFamily: FONT, fontSize: 10, formatter: p => fa(p.value) } }]
      });
    },
    maturity(r) {
      if (r.maturity.level == null) return null;
      const names = ["Reactive", "Basic and people-dependent", "Standardized", "Managed and data-driven", "Optimized and intelligent"];
      return Object.assign(base(), {
        grid: { left: 12, right: 12, top: 30, bottom: 64, containLabel: false },
        xAxis: { type: "category", data: names.map((n, i) => `Level ${fa(i + 1)}\n${n}`), axisLabel: { fontFamily: FONT, fontSize: 10, interval: 0, lineHeight: 15, width: 90, overflow: "break" } },
        yAxis: { show: false, max: 5.6 },
        series: [{ type: "bar", data: names.map((_, i) => ({ value: i + 1, itemStyle: { color: i + 1 === r.maturity.level ? C.blue : i + 1 === r.target.level ? "rgba(190,144,85,.45)" : "#efe9e1", borderRadius: [6, 6, 0, 0] } })),
          barWidth: "62%", label: { show: true, position: "top", fontFamily: FONT, fontSize: 11, formatter: p => (p.dataIndex + 1 === r.maturity.level ? "Current state" : p.dataIndex + 1 === r.target.level ? "Target" : "") } }]
      });
    },
    erpMatrix(r) {
      const n = r.indices.ENI.value, e = r.indices.ERI.value; if (n == null || e == null || ["conditional", "insufficient"].includes(r.erp.status)) return null;
      return Object.assign(base(), {
        grid: { left: 56, right: 20, top: 26, bottom: 50 },
        xAxis: { name: "ERP implementation readiness (ERI)", nameLocation: "middle", nameGap: 30, min: 0, max: 100, nameTextStyle: { fontFamily: FONT }, axisLabel: { formatter: v => fa(v) }, splitLine: { show: false } },
        yAxis: { name: "ERP necessity (ENI)", nameLocation: "middle", nameGap: 38, min: 0, max: 100, nameTextStyle: { fontFamily: FONT }, axisLabel: { formatter: v => fa(v) }, splitLine: { show: false } },
        series: [{ type: "scatter", symbolSize: 18, itemStyle: { color: C.blue, borderColor: "#fff", borderWidth: 2 }, data: [[e, n]],
          label: { show: true, position: "top", fontFamily: FONT, fontWeight: 700, formatter: "Your organization" },
          markArea: { silent: true, label: { fontFamily: FONT, fontSize: 10.5, color: C.muted }, data: [
            [{ xAxis: 0, yAxis: 50, name: "Necessary, but not ready", itemStyle: { color: "rgba(189,144,85,.10)" } }, { xAxis: 50, yAxis: 100 }],
            [{ xAxis: 50, yAxis: 50, name: "Necessary and ready", itemStyle: { color: "rgba(154,106,42,.08)" } }, { xAxis: 100, yAxis: 100 }],
            [{ xAxis: 0, yAxis: 0, name: "Neither necessary nor ready", itemStyle: { color: "rgba(11,20,36,.03)" } }, { xAxis: 50, yAxis: 50 }],
            [{ xAxis: 50, yAxis: 0, name: "Ready, but low necessity", itemStyle: { color: "rgba(42,209,245,.07)" } }, { xAxis: 100, yAxis: 50 }]] } }]
      });
    },
    fit(r, compact) {
      const ns = r.fit.needs; if (!ns.length || r.fit.code === "INSUFFICIENT") return null;
      const col = { Available: C.blue, Beta: C.cyan, Partial: C.goldL };
      return Object.assign(base(), {
        grid: { left: 6, right: 70, top: 16, bottom: 24, containLabel: true },
        xAxis: { type: "value", max: 100, axisLabel: { formatter: v => fa(v) }, splitLine: { lineStyle: { color: C.line } } },
        yAxis: { type: "category", inverse: true, data: ns.map(n => (n.critical ? "★ " : "") + n.name), axisLabel: { fontFamily: FONT, fontSize: compact ? 9.5 : 11 } },
        tooltip: { formatter: p => `${ns[p.dataIndex].name}<br/>Status in LignoX: ${ns[p.dataIndex].statusLabel}<br/>Calculated coverage: ${fa(Math.round(ns[p.dataIndex].coverage * 100))} out of 100` },
        series: [{ type: "bar", barWidth: compact ? 9 : 12, data: ns.map(n => ({ value: Math.round(n.coverage * 100), itemStyle: { color: col[n.status] || "#c7ced9", borderRadius: [0, 4, 4, 0] } })),
          label: { show: true, position: "right", fontFamily: FONT, fontSize: 10, formatter: p => ns[p.dataIndex].statusLabel } }]
      });
    },
    confidence(r) {
      const v = r.confidence.value;
      return Object.assign(base(), { series: [{ type: "gauge", startAngle: 200, endAngle: -20, min: 0, max: 100, radius: "92%", center: ["50%", "60%"],
        progress: { show: true, width: 14, itemStyle: { color: v >= 75 ? C.blue : v >= 50 ? C.goldL : C.gold } }, axisLine: { lineStyle: { width: 14, color: [[1, "#efe9e1"]] } },
        axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false }, pointer: { show: false }, anchor: { show: false },
        title: { show: true, offsetCenter: [0, "34%"], fontFamily: FONT, fontSize: 12, color: C.muted },
        detail: { valueAnimation: false, offsetCenter: [0, "-4%"], fontFamily: FONT, fontSize: 30, fontWeight: 800, color: C.ink, formatter: x => fa(Math.round(x)) },
        data: [{ value: v, name: "Confidence: " + r.confidence.level }] }] });
    },
    pareto(r) {
      const fs = r.findings.slice(0, 10); if (fs.length < 2) return null;
      const tot = fs.reduce((s, f) => s + f.severity, 0); let acc = 0;
      const cum = fs.map(f => Math.round(((acc += f.severity) / tot) * 100));
      return Object.assign(base(), {
        grid: { left: 40, right: 44, top: 30, bottom: 80 },
        legend: { top: 0, textStyle: { fontFamily: FONT }, data: ["Issue severity", "Cumulative share"] },
        xAxis: { type: "category", data: fs.map(f => f.domainName), axisLabel: { fontFamily: FONT, fontSize: 10, interval: 0, rotate: 35 } },
        yAxis: [{ type: "value", max: 100, axisLabel: { formatter: v => fa(v) } }, { type: "value", max: 100, axisLabel: { formatter: v => fa(v) }, splitLine: { show: false } }],
        series: [{ name: "Issue severity", type: "bar", data: fs.map(f => f.severity), itemStyle: { color: C.gold, borderRadius: [4, 4, 0, 0] }, barWidth: "50%" },
          { name: "Cumulative share", type: "line", yAxisIndex: 1, data: cum, itemStyle: { color: C.blue }, lineStyle: { color: C.blue } }]
      });
    },
    impactUrgency(r) {
      const fs = r.findings; if (!fs.length) return null;
      return Object.assign(base(), {
        grid: { left: 50, right: 20, top: 20, bottom: 50 },
        xAxis: { name: "Urgency (model estimate)", nameLocation: "middle", nameGap: 30, min: 0, max: 100, nameTextStyle: { fontFamily: FONT }, axisLabel: { formatter: v => fa(v) }, splitLine: { lineStyle: { color: C.line } } },
        yAxis: { name: "Impact severity", nameLocation: "middle", nameGap: 34, min: 0, max: 100, nameTextStyle: { fontFamily: FONT }, axisLabel: { formatter: v => fa(v) }, splitLine: { lineStyle: { color: C.line } } },
        tooltip: { formatter: p => `${fs[p.dataIndex].title}<br/>Impact: ${fa(p.value[1])} · Urgency: ${fa(p.value[0])}` },
        series: [{ type: "scatter", symbolSize: 14, data: fs.map(f => [f.urgency, f.impactScore]), itemStyle: { color: C.gold, borderColor: "#fff" },
          label: { show: true, position: "right", fontFamily: FONT, fontSize: 9.5, formatter: p => fs[p.dataIndex].domainName },
          markLine: { silent: true, symbol: "none", lineStyle: { color: C.line, type: "dashed" }, data: [{ xAxis: 50 }, { yAxis: 50 }], label: { show: false } } }]
      });
    },
    solutions(r, types) {
      const d = r.solutionsDistribution, keys = Object.keys(d); if (!keys.length) return null;
      const tot = keys.reduce((s, k) => s + d[k], 0);
      const pal = [C.blue, C.gold, C.cyan, C.goldL, C.sky, C.blue2, C.brown, "#6e6e73", "#9a6a2a"];
      return Object.assign(base(), {
        tooltip: { formatter: p => `${p.name}: ${fa(p.value)} Action` },
        legend: { bottom: 0, textStyle: { fontFamily: FONT, fontSize: 10.5 } },
        series: [{ type: "pie", radius: ["40%", "66%"], center: ["50%", "44%"], data: keys.map((k, i) => ({ name: types[k] || k, value: d[k], itemStyle: { color: pal[i % pal.length] } })),
          label: { fontFamily: FONT, fontSize: 10.5, formatter: p => fa(p.value) } }]
      });
    },
    alternatives(r) {
      const a = r.alternatives; if (!a.length) return null;
      return Object.assign(base(), {
        grid: { left: 6, right: 90, top: 10, bottom: 24, containLabel: true },
        xAxis: { type: "value", max: 100, show: false },
        yAxis: { type: "category", inverse: true, data: a.map(x => x.name), axisLabel: { fontFamily: FONT, fontSize: 11 } },
        series: [{ type: "bar", barWidth: 12, data: a.map(x => ({ value: x.value, itemStyle: { color: x.value >= 80 ? C.blue : x.value >= 55 ? C.sky : x.value >= 30 ? C.goldL : "#d5dbe4", borderRadius: [0, 4, 4, 0] } })),
          label: { show: true, position: "right", fontFamily: FONT, fontSize: 10.5, formatter: p => a[p.dataIndex].suitability } }]
      });
    }
  };

  /* table fallbacks (also used in the PDF) */
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const tables = {
    domains(r) {
      return `<table class="rt"><thead><tr><th>Area</th><th>Score</th><th>Status</th><th>Target</th><th>Gap</th></tr></thead><tbody>${Object.values(r.domains).filter(d => d.status !== "na").map(d =>
        `<tr><td>${esc(d.name)}</td><td>${d.status === "ok" ? fa(d.score) : "Insufficient data"}</td><td>${esc(d.band || "—")}</td><td>${fa(r.target.score)}</td><td>${d.status === "ok" ? fa(Math.max(0, r.target.score - d.score)) : "—"}</td></tr>`).join("")}</tbody></table>`;
    },
    heatmap(r) {
      const dims = [["define", "Define"], ["measure", "Measurement"], ["execute", "Execute"], ["improve", "Improve"]];
      return `<table class="rt"><thead><tr><th>Area</th>${dims.map(d => `<th>${d[1]}</th>`).join("")}</tr></thead><tbody>${Object.values(r.domains).filter(d => d.status !== "na").map(d =>
        `<tr><td>${esc(d.name)}</td>${dims.map(([k]) => `<td style="background:${bandColor(d.dims[k])}22">${d.dims[k] == null ? "—" : fa(Math.round(d.dims[k]))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    },
    fit(r) {
      if (!r.fit.needs.length) return `<p class="muted">No specific software need was identified for assessing fit.</p>`;
      return `<table class="rt"><thead><tr><th>Need</th><th>Source</th><th>Status in LignoX</th><th>Calculated coverage</th></tr></thead><tbody>${r.fit.needs.map(n =>
        `<tr><td>${n.critical ? "★ " : ""}${esc(n.name)}</td><td>${esc(n.from.join(", "))}</td><td>${esc(n.statusLabel)}</td><td>${fa(Math.round(n.coverage * 100))} out of 100</td></tr>`).join("")}</tbody></table>`;
    },
    findings(r) {
      if (!r.findings.length) return `<p class="muted">No issue of significant severity was found in the answers.</p>`;
      return `<table class="rt"><thead><tr><th>Issue</th><th>Severity</th><th>Impact</th><th>Urgency</th><th>Confidence</th></tr></thead><tbody>${r.findings.map(f =>
        `<tr><td>${esc(f.title)}</td><td>${fa(f.severity)}</td><td>${fa(f.impactScore)}</td><td>${fa(f.urgency)}</td><td>${esc(f.confidenceLabel)}</td></tr>`).join("")}</tbody></table>`;
    },
    alternatives(r) {
      return `<table class="rt"><thead><tr><th>Option</th><th>Fit</th><th>Explanation</th></tr></thead><tbody>${r.alternatives.map(a => `<tr><td>${esc(a.name)}</td><td>${esc(a.suitability)}</td><td>${esc(a.reason)}</td></tr>`).join("")}</tbody></table>`;
    }
  };

  function reliability(result) {
    const metrics = Object.values(result.indices).filter(metric => metric.reliability);
    if (!metrics.length) return "";
    const status = {observed: "Observed", conditional: "Conditional", insufficient: "Insufficient data"};
    const missing = {dk: "Don't know", missing: "Unanswered", na: "Declared not applicable", conflict: "Inconsistent"};
    return `<section class="x-card"><h3>Reliability of the decision indices</h3><p>Ranges show the span of possible answers. Statistical validity and field validation have not been assessed. This is a single-respondent, self-reported assessment.</p><p>${esc(result.erp.title)}</p><ul>${metrics.map(({name, reliability: a}) =>
      `<li><b>${esc(name)}</b> · ${status[a.status]} · ${fa(a.evidence.valid)} of ${fa(a.evidence.applicable)} valid answers${a.range ? ` · range ${fa(a.range.min)} to ${fa(a.range.max)}` : ""}${a.unresolved.length ? `<ul>${a.unresolved.map(factor => `<li>${esc(factor.id)} · ${missing[factor.status]} · ${esc(factor.question)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul></section>`;
  }
  root.LX360Charts = { opts, tables, fa, esc, reliability, bandColor, C, FONT };
})(typeof self !== "undefined" ? self : this);
