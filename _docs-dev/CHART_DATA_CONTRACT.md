# Report chart data

charts.indices contains stable key, Persian name and numeric score or null. charts.domainScores includes status ok/na/insufficient with score or null. charts.erpMatrix separates necessity and readiness; the position is undefined unless both values exist. Use the complete 0–100 scale and make unavailable evidence explicit. The PDF renders vector index bars and domain heatmap cells. The radar and full matrix views are still pending.

Pareto needs a measurable additive quantity. Trends require comparable historical assessments. Perception gaps require matched multi-respondent data. Gap visuals require a declared target or reference. These data conditions cannot be inferred from a missing or zero score.

The online report uses report-charts.js for ECharts radar, heatmap, ERP scatter bands, declared target comparison and a planning-window timeline. erpThresholds carries canonical cut points. timeline rows contain an action id, label and [start day,end day]. The timeline describes estimated windows, not observed dates or committed durations.

PDF vector adapters live in _website/report_graphics.py; input is the same report contract as online. Radar excludes nulls, the ERP marker requires both dimensions and the timeline labels join to the action ids. Status color is supplemented by numeric labels.
