# D4 — PDF reports (Scan & Deep)

Files: `_website/reports.py` (layout/pagination), `_website/report_graphics.py` (vector components). Presentation only.

## Contract (unchanged)
- `scan_report(row, *, sample=False)` renders `build_scan_readout(row)`; `deep_report(row, *, sample=False)` renders `row["result"]`. `sample` is an optional presentation flag (default False) that prints «نمونه با داده مصنوعی — داده نمایشی» on cover and every footer. Callers (`main.py`, `mail.py`, `deep.py`) are untouched.
- No score is computed, rounded or combined. Null → «داده کافی نیست» (dashed track/tile/box), never 0. Domain status `na` → «نامرتبط». Index status `multi-respondent-only` gets its own note.
- Same selections as before: top 5 findings, top 3 strengths/issues, roadmap ≤7 (≤2 of the 90-day window), why[:4], missing[:3], limitations[:5]. Report id = DB display sequence + Tehran Jalali date (`LX360-SCAN-YYYYMMDD-NNNN`, `LX360-DEEP-YYYYMMDD-<order8>`).

## Font
ONE constant: `FONT_PATH` in `reports.py` (Vazirmatn variable, OFL). Regular (400) and bold (700) instances are derived from it with distinct PostScript names. To switch to licensed IRANSans later, point `FONT_PATH` at the file (a static file works too; bold then needs its own path).

## Layout (A4, white, print-safe, RTL)
Cover (original `assets/img/logo.jpg`, colour-keyed onto white; kicker, title, meta grid with Jalali + Gregorian date, report id, model version; contents) → numbered chapters with running header (logo + chapter) and footer (`صفحه n از N`, report id, sample label). Page totals via a deferred-chrome canvas.

Scan: 01 executive summary (decision callout, 4 KPI cards, gap, strengths/issues) · 02 index bars + evidence coverage strip · 03 domain heatmap + radar · 04 finding cards (linked action id) · 05 root-cause hypotheses (hypotheses | validation) · 06 ERP matrix + necessity/readiness bars, fit, alternatives · 07 Gantt + action table · 08 limitations, coverage, fingerprint.
Deep: 01 KPI cards, top findings table, limitations · 02 heatmap + radar · 03 domain detail (قوت/ضعف tags with evidence ids) · 04 finding cards + linked action ids · 05 ERP from frozen Scan baseline (bars, no matrix: Deep has no thresholds) + baseline indices · 06 Gantt + action table · 07 method + evidence appendix.

## Components (`report_graphics.py`)
`kpi_card`, `index_bar`, `heatmap` + `heat_legend` (display tones <40 / 40–59 / ≥60, same bands the old renderer shaded), `mini_radar` (excludes nulls, needs ≥3, numbers match heatmap tiles), `decision_matrix` (marker only if both dimensions; dashed thresholds from `charts.erpThresholds`), `roadmap_windows` (RTL Gantt, day 0 on the right, rows labelled with action id + title; captioned as estimated windows, not commitments), `evidence_strip`, `tag`. Wrapping glues consecutive Latin/number words so phrases like «LignoX 360 Scan» never split across bidi lines.

## Palette
Ink #141210, text #2b2824, muted #686157, hairline #e2dcd1, surface #f6f4f0, gold #b08a4f (rules, matrix marker, first KPI accent only), gold text #7a5820 (AA on white).

## Evidence
Synthetic samples (scenarios s7, s8 from `_tests/360/fixtures.js`, labelled sample): `/workspace/work/lx/v3-shots/pdf/` (PDF + PNG page renders). s8 exercises the null states.
