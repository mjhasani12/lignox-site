/* LignoX 360 Deep — report charts (Apache ECharts, SVG renderer, RTL-aware, Persian digits).
 * Built only from the engine result R and the report's derived layer D. Domains without enough data are
 * drawn grey and hatched (never as 0). No percentages are rendered.
 * Browser: window.LX360DeepCharts.mountAll(rootEl, R, D)
 */
(function (root) {
  "use strict";
  const FA = "۰۱۲۳۴۵۶۷۸۹", fa = n => String(n).replace(/\d/g, d => FA[d]);
  const FONT = "\"LX Vazir\", Vazirmatn, Tahoma, sans-serif";
  const C = { ink: "#0d0607", muted: "#6e6e73", acc: "#9a6a2a", dec: "#be9055", grid: "rgba(13,6,7,.07)", ref: "rgba(13,6,7,.45)", na: "#ececef", naLine: "#c4c4ca", soft: "#f6f1ea", ink2: "#2a2021" };
  const LV = ["#efe3d1", "#dcc09a", "#be9055", "#9a6a2a", "#5c3f17"]; // maturity level 1..5
  const LVTXT = ["#0d0607", "#0d0607", "#0d0607", "#ffffff", "#ffffff"];
  const DECAL = { symbol: "rect", dashArrayX: [1, 0], dashArrayY: [3, 4], rotation: -Math.PI / 4, color: C.naLine, symbolSize: 1 };
  const INS = "داده کافی نیست";
  const lvlOf = (R, s) => { let k = 0; R.maturityLevels.forEach((l, i) => { if (s >= l.min) k = i; }); return k; };
  const small = () => window.innerWidth < 600;
  // labels are drawn in an LTR SVG; wrap them in an RTL embedding so mixed Persian/Latin text keeps its order
  const rl = s => "\u202B" + s + "\u202C";
  // labels are never cut: long names wrap onto extra lines (word boundaries, n characters per line)
  const lines = (s, n) => { const out = []; let ln = ""; String(s).split(/\s+/).forEach(w => { if (ln && (ln + " " + w).length > n) { out.push(ln); ln = w; } else ln = ln ? ln + " " + w : w; }); if (ln) out.push(ln); return out; };
  const short = (s, n) => lines(s, n).map(rl).join("\n");
  const maxLines = (arr, n) => arr.reduce((m, s) => Math.max(m, lines(s, n).length), 1);
  /** height a category chart needs so wrapped labels never overlap: category rows are equal, so rows × (most lines × line height) + chrome */
  const needH = (names, n, lh, chrome, minRow) => chrome + names.length * Math.max(minRow, maxLines(names, n) * lh + 6);
  const base = () => ({ animation: false, textStyle: { fontFamily: FONT, color: C.ink }, aria: { enabled: false },
    tooltip: { confine: true, textStyle: { fontFamily: FONT, fontSize: 12.5, color: C.ink }, backgroundColor: "#fff", borderColor: "rgba(13,6,7,.12)", extraCssText: "direction:rtl;text-align:right;max-width:280px;white-space:normal;" } });
  const axisTxt = { color: C.muted, fontFamily: FONT, fontSize: 11.5 };
  const nameTxt = { color: C.ink, fontFamily: FONT, fontSize: 12.5 };

  const B = {
    gauge(R) {
      const s = R.overall.score;
      if (s == null) return { empty: R.overall.reason || INS };
      return Object.assign(base(), { series: [{ type: "gauge", startAngle: 200, endAngle: -20, min: 0, max: 100, radius: "92%", center: ["50%", "62%"],
        axisLine: { lineStyle: { width: 14, color: R.maturityLevels.map((l, i) => [(R.maturityLevels[i + 1] ? R.maturityLevels[i + 1].min : 100) / 100, LV[i]]) } },
        progress: { show: false }, pointer: { length: "58%", width: 4, itemStyle: { color: C.ink } }, anchor: { show: true, size: 10, itemStyle: { color: C.ink } },
        axisTick: { show: false }, splitLine: { distance: -14, length: 14, lineStyle: { color: "#fff", width: 2 } },
        axisLabel: { distance: 20, color: C.muted, fontFamily: FONT, fontSize: 11, formatter: v => (v % 20 === 0 ? fa(v) : "") },
        title: { offsetCenter: [0, "52%"], fontFamily: FONT, fontSize: 13, color: C.muted },
        detail: { offsetCenter: [0, "28%"], fontFamily: FONT, fontSize: 34, fontWeight: 800, color: C.ink, formatter: v => fa(v) },
        data: [{ value: s, name: R.overall.maturity ? R.overall.maturity.label : "" }] }] });
    },
    maturity(R, D) {
      const cats = D.maturityDist.map(m => "سطح " + fa(m.level)).concat(D.insufficient.length ? ["داده\nکافی نیست"] : []);
      const data = D.maturityDist.map((m, i) => ({ value: m.count, itemStyle: { color: LV[i], borderRadius: [4, 4, 0, 0] } }))
        .concat(D.insufficient.length ? [{ value: D.insufficient.length, itemStyle: { color: C.na, decal: DECAL, borderRadius: [4, 4, 0, 0] } }] : []);
      const mx = Math.max(1, ...data.map(d => d.value));
      return Object.assign(base(), { grid: { left: 12, right: 30, top: 26, bottom: 44 },
        tooltip: Object.assign(base().tooltip, { trigger: "item", formatter: p => p.name + "<br>" + fa(p.value) + " حوزه" + (D.maturityDist[p.dataIndex] ? "<br>" + (D.maturityDist[p.dataIndex].domains.join("، ") || "") : "") }),
        xAxis: { type: "category", data: cats, inverse: true, axisTick: { show: false }, axisLine: { lineStyle: { color: C.grid } }, axisLabel: Object.assign({}, axisTxt, { interval: 0, hideOverlap: false, margin: 8, lineHeight: 15, fontSize: small() ? 10 : 11 }) },
        yAxis: { type: "value", position: "right", minInterval: 1, max: mx + 1, splitLine: { lineStyle: { color: C.grid } }, axisLabel: Object.assign({}, axisTxt, { formatter: v => fa(v) }) },
        series: [{ type: "bar", data, barMaxWidth: 40, barCategoryGap: "38%", label: { show: true, position: "top", fontFamily: FONT, fontWeight: 700, color: C.ink, formatter: p => fa(p.value) } }] });
    },
    radar(R, D) {
      const ds = D.shown, sm = small(), tgt = R.target;
      return Object.assign(base(), {
        legend: { bottom: 0, itemWidth: 18, itemHeight: 8, textStyle: Object.assign({}, axisTxt), data: ["وضعیت فعلی"].concat(tgt ? ["هدف"] : []) },
        tooltip: Object.assign(base().tooltip, { trigger: "item", formatter: () => ds.map(d => d.name + ": " + (d.enough ? fa(d.score) : INS)).join("<br>") }),
        radar: { indicator: ds.map(d => ({ name: (sm ? short(d.name, 11) : short(d.name, 20)) + (d.enough ? "" : " *"), max: 100, color: d.enough ? C.ink : "#8a8a90" })),
          radius: sm ? "60%" : "68%", center: ["50%", "48%"], splitNumber: 5, nameGap: sm ? 4 : 8,
          axisName: { fontFamily: FONT, fontSize: sm ? 9.5 : 11.5 },
          splitArea: { areaStyle: { color: ["#fff", "#fbf8f4"] } }, splitLine: { lineStyle: { color: C.grid } }, axisLine: { lineStyle: { color: C.grid } } },
        series: [{ type: "radar", symbol: "circle", symbolSize: 4, data: [
          { name: "وضعیت فعلی", value: ds.map(d => (d.enough ? d.score : "-")), lineStyle: { color: C.acc, width: 2 }, itemStyle: { color: C.acc }, areaStyle: { color: "rgba(190,144,85,.18)" } }]
          .concat(tgt ? [{ name: "هدف", value: ds.map(() => tgt.score), symbol: "none", lineStyle: { color: C.muted, type: "dashed", width: 1.4 }, itemStyle: { color: C.muted } }] : []) }],
        graphic: D.insufficient.length ? [{ type: "text", left: 6, top: 4, style: { text: "* " + INS, fill: C.muted, font: "11px " + FONT } }] : []
      });
    },
    bars(R, D) {
      const sm = small(), tgt = R.target;
      const ds = D.shown.slice().sort((a, b) => (b.enough - a.enough) || ((a.score || 0) - (b.score || 0)));
      const cats = ds.map(d => (sm ? short(d.name, 14) : short(d.name, 28)));
      const score = ds.map(d => d.enough ? { value: d.score, itemStyle: { color: LV[lvlOf(R, d.score)], borderRadius: [0, 3, 3, 0] } }
        : { value: 100, itemStyle: { color: C.na, decal: DECAL }, label: { show: true, position: "inside", formatter: INS, color: "#55555a", fontSize: 11, fontFamily: FONT, backgroundColor: "#fff", padding: [1, 6] } });
      const gap = ds.map(d => (tgt && d.enough && d.score < tgt.score ? tgt.score - d.score : 0));
      return Object.assign(base(), { _minH: needH(ds.map(d => d.name), sm ? 14 : 28, sm ? 13 : 16, 50, 18), grid: { left: 34, right: sm ? 108 : 192, top: 18, bottom: 22 },
        tooltip: Object.assign(base().tooltip, { trigger: "axis", axisPointer: { type: "shadow" }, formatter: ps => { const d = ds[ps[0].dataIndex];
          return d.name + "<br>" + (d.enough ? "امتیاز " + fa(d.score) + " · " + d.maturity.label + (tgt ? "<br>" + (d.score >= tgt.score ? "به هدف رسیده" : "فاصله تا هدف " + fa(tgt.score - d.score)) : "") : INS); } }),
        xAxis: { type: "value", max: 100, interval: 20, inverse: true, splitLine: { lineStyle: { color: C.grid } }, axisLabel: Object.assign({}, axisTxt, { formatter: v => fa(v) }) },
        yAxis: { type: "category", data: cats, position: "right", axisTick: { show: false }, axisLine: { show: false }, axisLabel: Object.assign({}, nameTxt, { fontSize: sm ? 11 : 12.5, lineHeight: sm ? 13 : 16, interval: 0, margin: 10 }) },
        series: [
          { type: "bar", stack: "s", data: score, barWidth: 14, label: { show: true, position: "insideLeft", formatter: p => (ds[p.dataIndex].enough ? fa(p.value) : INS), color: C.ink, fontFamily: FONT, fontSize: 11, fontWeight: 700, distance: -26 },
            markLine: tgt ? { symbol: "none", silent: true, lineStyle: { color: C.ref, type: "dashed", width: 1.2 }, label: { formatter: "هدف " + fa(tgt.score), fontFamily: FONT, color: C.muted, fontSize: 11, position: "end" }, data: [{ xAxis: tgt.score }] } : undefined },
          { type: "bar", stack: "s", data: gap.map(v => ({ value: v, itemStyle: { color: "rgba(190,144,85,.16)", borderColor: C.dec, borderWidth: 1, borderType: "dashed", decal: Object.assign({}, DECAL, { color: "rgba(154,106,42,.35)" }) } })), barWidth: 14, silent: true }
        ] });
    },
    heatmap(R, D) {
      const ds = D.shown, sm = small(), dims = D.DIMS;
      const data = []; ds.forEach((d, y) => dims.forEach(([k], x) => { const v = d.dims[k];
        data.push(v == null ? { value: [x, y, -1], itemStyle: { color: "#e6e6e9" }, label: { color: "#6e6e73" } } : { value: [x, y, v], itemStyle: { color: LV[lvlOf(R, v)] }, label: { color: LVTXT[lvlOf(R, v)] } }); }));
      return Object.assign(base(), { _minH: needH(ds.map(d => d.name), sm ? 14 : 28, sm ? 13 : 16, 64, 18), grid: { left: 8, right: sm ? 104 : 192, top: sm ? 52 : 46, bottom: 8 },
        tooltip: Object.assign(base().tooltip, { formatter: p => ds[p.value[1]].name + " · " + dims[p.value[0]][1] + "<br>" + (p.value[2] < 0 ? INS : "امتیاز " + fa(p.value[2])) }),
        xAxis: { type: "category", data: dims.map(x => (sm ? short(x[1], 10) : x[1])), position: "top", inverse: true, splitArea: { show: false }, axisTick: { show: false }, axisLine: { show: false }, axisLabel: Object.assign({}, axisTxt, { interval: 0, fontSize: sm ? 10.5 : 12 }) },
        yAxis: { type: "category", data: ds.map(d => (sm ? short(d.name, 14) : short(d.name, 28))), inverse: true, position: "right", axisTick: { show: false }, axisLine: { show: false }, axisLabel: Object.assign({}, nameTxt, { fontSize: sm ? 11 : 12.5, lineHeight: sm ? 13 : 16, interval: 0 }) },
        series: [{ type: "heatmap", data, itemStyle: { borderColor: "#fff", borderWidth: 2, borderRadius: 3 },
          label: { show: true, fontFamily: FONT, fontSize: 11, formatter: p => (p.value[2] < 0 ? "—" : fa(p.value[2])) } }] });
    },
    complete(R, D) {
      const ds = D.shown, sm = small();
      const mk = (name, key, color, extra) => Object.assign({ name, type: "bar", stack: "c", barWidth: 12, data: ds.map(d => d[key]), itemStyle: Object.assign({ color }, extra || {}),
        label: { show: key === "answered", position: "insideRight", formatter: p => (p.value ? fa(p.value) : ""), color: "#fff", fontSize: 10.5, fontFamily: FONT } });
      return Object.assign(base(), { _minH: needH(ds.map(d => d.name + " *"), sm ? 14 : 30, sm ? 13 : 16, 70, 18), grid: { left: 10, right: sm ? 104 : 192, top: 34, bottom: 22 },
        legend: { top: 0, right: 0, itemWidth: 12, itemHeight: 8, textStyle: axisTxt },
        tooltip: Object.assign(base().tooltip, { trigger: "axis", axisPointer: { type: "shadow" }, formatter: ps => { const d = ds[ps[0].dataIndex];
          return d.name + "<br>معتبر " + fa(d.answered) + " · نمی‌دانم " + fa(d.dontKnow) + " · بی‌پاسخ " + fa(d.unansweredCount) + (d.notApplicable ? " · موضوعیت ندارد " + fa(d.notApplicable) : "") + (d.enough ? "" : "<br>" + INS); } }),
        xAxis: { type: "value", inverse: true, max: 12, interval: 3, splitLine: { lineStyle: { color: C.grid } }, axisLabel: Object.assign({}, axisTxt, { formatter: v => fa(v) }),
          name: "تعداد پرسش", nameLocation: "middle", nameGap: 22, nameTextStyle: axisTxt },
        yAxis: { type: "category", data: ds.map(d => (sm ? short(d.name + (d.enough ? "" : " *"), 14) : short(d.name + (d.enough ? "" : " *"), 30))), inverse: true, position: "right", axisTick: { show: false }, axisLine: { show: false }, axisLabel: Object.assign({}, nameTxt, { fontSize: sm ? 11 : 12.5, lineHeight: sm ? 13 : 16, interval: 0 }) },
        series: [mk("معتبر", "answered", C.acc), mk("نمی‌دانم", "dontKnow", C.na, { decal: DECAL }), mk("بی‌پاسخ", "unansweredCount", "#f7f7f8", { borderColor: C.naLine, borderWidth: 1 }),
          {
            type: "line", silent: true, data: [], markLine: { symbol: "none", lineStyle: { color: C.ref, type: "dashed" }, label: { formatter: "حداقل " + fa(R.domainMinValid), fontFamily: FONT, color: C.muted, fontSize: 11 }, data: [{ xAxis: R.domainMinValid }] }
          }] });
    },
    matrix(R, D) {
      const sm = small(), rs = D.recs;
      if (!rs.length) return { empty: "توصیه‌ای برای ترسیم ماتریس اولویت استخراج نشد." };
      const seen = {};
      const pts = rs.map(r => { const k = Math.round(r.effort * 2) + ":" + Math.round(r.impact * 2), j = (seen[k] = (seen[k] || 0) + 1) - 1;
        const ang = j * 2.4, rad = j ? 0.2 + 0.06 * j : 0;
        return { value: [r.effort + Math.cos(ang) * rad, r.impact + Math.sin(ang) * rad], r }; });
      const q = (x1, y1, x2, y2, t, c) => [{ xAxis: x1, yAxis: y1, name: t, itemStyle: { color: c }, label: { position: y2 > 5 ? "insideTop" : "insideBottom", distance: 6 } }, { xAxis: x2, yAxis: y2 }];
      return Object.assign(base(), { grid: { left: 40, right: 40, top: 18, bottom: 44 },
        tooltip: Object.assign(base().tooltip, { formatter: p => p.data.r ? fa(p.data.r.n) + ". " + p.data.r.text + "<br>" + p.data.r.quadName + " · " + p.data.r.owner : "" }),
        xAxis: { type: "value", min: 1, max: 5, inverse: true, interval: 1, name: "تلاش لازم ←", nameLocation: "middle", nameGap: 26, nameTextStyle: axisTxt, splitLine: { show: false }, axisLine: { lineStyle: { color: C.grid } }, axisLabel: Object.assign({}, axisTxt, { formatter: v => (v === 1 ? "کم" : v === 5 ? "زیاد" : "") }) },
        yAxis: { type: "value", min: 1, max: 5.7, interval: 1, position: "right", name: "اثر برآوردی", nameLocation: "middle", nameGap: 28, nameRotate: -90, nameTextStyle: axisTxt, splitLine: { show: false }, axisLine: { lineStyle: { color: C.grid } }, axisLabel: Object.assign({}, axisTxt, { formatter: v => (v === 1 ? "کم" : v === 5 ? "زیاد" : "") }) },
        series: [{ type: "scatter", data: pts, symbolSize: sm ? 20 : 24,
          itemStyle: { color: p => (p.data.r.group === "quick" ? C.dec : C.ink2), opacity: .92, borderColor: "#fff", borderWidth: 1.5 },
          label: { show: true, formatter: p => fa(p.data.r.n), color: "#fff", fontFamily: FONT, fontSize: sm ? 10 : 11, fontWeight: 700 },
          markArea: { silent: true, label: { fontFamily: FONT, fontSize: sm ? 10.5 : 12, color: C.muted, fontWeight: 700 },
            data: [q(1, 3, 2.6, 5.7, "برد سریع", "rgba(190,144,85,.10)"), q(2.6, 3, 5, 5.7, "پروژه ساختاری", "rgba(13,6,7,.035)"), q(1, 1, 2.6, 3, "کار تکمیلی", "rgba(13,6,7,.015)"), q(2.6, 1, 5, 3, "بازنگری یا تعویق", "rgba(13,6,7,.03)")] } }],
        legend: { show: false } });
    },
    graph(R, D) {
      const sm = small(), L = R.linkMap; if (!L.length) return { empty: "پیوندی برای نمایش وجود ندارد." };
      const ids = []; L.forEach(l => { [l.from, l.to].forEach(x => { if (!ids.includes(x)) ids.push(x); }); });
      const n = ids.length, cx = 0, cy = 0;
      const nodes = ids.map((id, i) => { const d = D.byId[id], a = Math.PI / 2 + (2 * Math.PI * i) / n;
        return { id, name: d.name, x: cx + Math.cos(a) * 100, y: cy - Math.sin(a) * 100, symbolSize: sm ? 14 : 18, value: d.enough ? d.score : null,
          itemStyle: d.enough ? { color: LV[lvlOf(R, d.score)], borderColor: "#fff", borderWidth: 1.5 } : { color: "#fff", borderColor: C.naLine, borderWidth: 1.5, borderType: "dashed" },
          label: { show: true, position: Math.cos(a) > 0.05 ? "right" : Math.cos(a) < -0.05 ? "left" : (Math.sin(a) > 0 ? "top" : "bottom"), formatter: sm ? short(d.name, 11) : short(d.name, 28), fontFamily: FONT, fontSize: sm ? 9.5 : 11.5, color: d.enough ? C.ink : "#76767c" } }; });
      const links = L.map(l => ({ source: l.from, target: l.to, st: l.status, text: l.text,
        lineStyle: l.status === "weak" ? { color: C.acc, width: 3, opacity: .95, curveness: .15 } : l.status === "ok" ? { color: "rgba(13,6,7,.22)", width: 1, curveness: .15 } : { color: C.naLine, width: 1.2, type: "dashed", curveness: .15 } }));
      return Object.assign(base(), {
        tooltip: Object.assign(base().tooltip, { formatter: p => p.dataType === "edge" ? D.byId[p.data.source].name + " ← " + D.byId[p.data.target].name + "<br>" + p.data.text : p.data.name + "<br>" + (p.data.value == null ? INS : "امتیاز " + fa(p.data.value)) }),
        series: [{ type: "graph", layout: "none", roam: false, data: nodes, links, edgeSymbol: ["none", "arrow"], edgeSymbolSize: 7,
          left: sm ? 74 : 150, right: sm ? 74 : 150, top: 24, bottom: 24, emphasis: { focus: "adjacency" } }] });
    },
    gantt(R, D) {
      return ganttOpt(D.gantt, 13, [[0, 4, "مرحله ۱", "مرحله ۱ · تثبیت پایه"], [4, 8, "مرحله ۲", "مرحله ۲ · استانداردسازی"], [8, 13, "مرحله ۳", "مرحله ۳ · اندازه‌گیری"]],
        { blocker: C.acc, quick: C.dec, structural: C.ink2, kpi: C.muted }, "اقدامی برای زمان‌بندی وجود ندارد.");
    },
    solgantt(R, D) {
      const S = D.sol; if (!S || !S.gantt) return { empty: INS };
      return ganttOpt(S.gantt, 52, [[0, 4, "۳۰", "۳۰ روز"], [4, 8, "۶۰", "۶۰ روز"], [8, 13, "۹۰", "۹۰ روز"], [13, 26, "۱۸۰", "۱۸۰ روز"], [26, 52, "۳۶۵", "۳۶۵ روز"]],
        { quick: C.dec, action: C.acc, structural: C.ink2 }, "اقدامی برای زمان‌بندی وجود ندارد.");
    }
  };
  /* Gantt: phase names sit in a band above the plot, week numbers on the bottom axis — the two never share a row
     (the old layout drew phase labels over the top week axis and they overlapped). */
  function ganttOpt(G, max, phases, COL, emptyMsg) {
    const sm = small(); if (!G || !G.length) return { empty: emptyMsg };
    const full = G.map((g, i) => fa(i + 1) + ". " + g.text);
    // when any task name needs more than two lines (always on phones) the axis shows numbers and the full names are listed under the chart
    const numeric = sm || maxLines(full, 46) > 2;
    const lab = numeric ? G.map((g, i) => fa(i + 1)) : full.map(t => short(t, 46));
    const step = max > 20 ? 4 : 1;
    return Object.assign(base(), { _key: numeric ? G.map(g => g.text) : null, _minH: (numeric ? needH(lab, 46, 14, 70, 22) : needH(full, 46, 14, 70, 20)) + 14,
      grid: { left: 10, right: numeric ? 36 : 330, top: 34, bottom: 40 },
      tooltip: Object.assign(base().tooltip, { formatter: p => { const g = G[p.dataIndex]; return g.text + "<br>هفته " + fa(g.start) + " تا " + fa(g.end) + (g.domainName ? " · " + g.domainName : ""); } }),
      xAxis: { type: "value", min: 0, max, interval: step, inverse: true, position: "bottom", name: "هفته", nameLocation: "start", nameGap: 8, nameTextStyle: Object.assign({}, axisTxt, { fontSize: 10.5 }),
        splitLine: { lineStyle: { color: C.grid } }, axisLabel: Object.assign({}, axisTxt, { formatter: v => (v ? fa(v) : ""), fontSize: sm && max > 20 ? 9 : 10.5, hideOverlap: true }) },
      yAxis: { type: "category", data: lab, inverse: true, position: "right", axisTick: { show: false }, axisLine: { show: false }, axisLabel: Object.assign({}, nameTxt, { fontSize: sm ? 10.5 : 12, lineHeight: sm ? 12 : 14, interval: 0 }) },
      series: [
        { type: "bar", stack: "g", silent: true, data: G.map(g => g.start - 1), itemStyle: { color: "transparent" }, barWidth: 12,
          markArea: { silent: true, label: { fontFamily: FONT, color: C.muted, fontSize: sm ? 9.5 : 11, position: "top", distance: 6 },
            data: phases.map(([a, b, shortName, longName], i) => [{ xAxis: a, name: sm || (b - a) * (max > 20 ? 1 : 4) < 12 ? shortName : longName, itemStyle: { color: i % 2 ? "rgba(13,6,7,0)" : "rgba(190,144,85,.07)" } }, { xAxis: b }]) } },
        { type: "bar", stack: "g", data: G.map(g => ({ value: g.end - g.start + 1, itemStyle: { color: COL[g.kind] || C.acc, borderRadius: 3 } })), barWidth: 12 }
      ] });
  }

  const LEG = { gantt: [["رفع مانع", C.acc], ["اقدام سریع", C.dec], ["اقدام ساختاری", C.ink2], ["پایش شاخص", C.muted]], solgantt: [["اقدام فوری (۳۰ روز)", C.dec], ["اقدام اصلاحی", C.acc], ["گام ساختاری", C.ink2]], matrix: [["اقدام سریع", C.dec], ["اقدام ساختاری", C.ink2]],
    graph: [["هر دو حوزه ضعیف", C.acc], ["بدون ضعف هم‌زمان", "rgba(13,6,7,.3)"], [INS, C.naLine, 1]] };
  const inst = [], SMALL_H = { graph: 300, radar: 380 };
  function mountAll(rootEl, R, D) {
    inst.splice(0).forEach(c => { try { c.dispose(); } catch (e) { /* noop */ } });
    if (!root.echarts) return;
    rootEl.querySelectorAll(".dr-chart").forEach(el => {
      const k = el.dataset.chart, fn = B[k]; if (!fn) return;
      let opt; try { opt = fn(R, D); } catch (e) { opt = { empty: "ترسیم این نمودار ممکن نشد؛ جدول داده‌ها در دسترس است." }; }
      if (opt.empty) { el.classList.add("is-empty"); el.innerHTML = `<p>${opt.empty}</p>`; return; }
      if (LEG[k] && !el.previousElementSibling.classList.contains("dr-leg")) el.insertAdjacentHTML("beforebegin", `<p class="dr-leg" aria-hidden="true">${LEG[k].map(([t, c, d]) => `<span><i style="background:${d ? "transparent" : c};${d ? "border:1px dashed " + c : ""}"></i>${t}</span>`).join("")}</p>`);
      if (SMALL_H[k]) el.style.height = small() ? SMALL_H[k] + "px" : "";
      if (opt._minH) { el.dataset.minh = opt._minH; if (opt._minH > el.clientHeight) el.style.setProperty("--h", opt._minH + "px"); }
      delete opt._minH;
      const old = el.nextElementSibling; if (old && old.classList.contains("dr-gkey")) old.remove();
      if (opt._key) el.insertAdjacentHTML("afterend", `<ol class="dr-gkey">${opt._key.map(t => `<li>${String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))}</li>`).join("")}</ol>`);
      delete opt._key;
      const c = root.echarts.init(el, null, { renderer: "svg" }); c.setOption(opt); inst.push(c);
    });
  }
  /* Print: A4 content box is 186 mm (≈703 CSS px) wide; .dr-pair charts share it in two columns (18 px gap).
     Charts are re-laid out at that width so axis labels are never cut by the narrower print box. */
  const PRINT_W = 703, PAIR_GAP = 18;
  let printing = false;
  const fitPrint = () => inst.forEach(c => {
    const el = c.getDom(); if (!el) return;
    const w = el.closest(".dr-pair") ? Math.floor((PRINT_W - PAIR_GAP) / 2) : PRINT_W;
    const h = Math.max(Math.round((parseFloat(getComputedStyle(el).getPropertyValue("--h")) || 320) * 0.74), +el.dataset.minh || 0);
    if (el.dataset.minh) el.style.setProperty("height", h + "px", "important");
    c.resize({ width: w, height: h });
  });
  const fit = () => (printing ? fitPrint() : inst.forEach(c => { const el = c.getDom(); if (el && el.dataset.minh) el.style.removeProperty("height"); c.resize(); }));
  let t; const resize = () => { clearTimeout(t); t = setTimeout(fit, 120); };
  const resizeNow = () => fit();
  if (typeof window !== "undefined") {
    window.addEventListener("resize", resize);
    window.addEventListener("beforeprint", () => { printing = true; fitPrint(); });
    window.addEventListener("afterprint", () => { printing = false; fit(); });
    if (window.matchMedia) { const m = window.matchMedia("print"); if (m.addEventListener) m.addEventListener("change", e => { printing = e.matches; fit(); }); }
  }
  root.LX360DeepCharts = { mountAll, resize: resizeNow, builders: B };
})(typeof self !== "undefined" ? self : this);
