# Replaceable website components

| Component and source | Inputs | Responsibility |
|---|---|---|
| Account shell, ui/account.js | auth and organizations API | Forms and session-driven screen changes |
| Organization settings, ui/organization.js | profile and revision | Input of business context |
| Questionnaire shell, ui/scan.js and ui/deep.js | server question list, answers, current revision | Render, save, resume and review. Server decides relevance, valid values and completion. |
| Scan result widgets, ui/scan.js and ui/report-charts.js | scan-management-1 | KPI, findings, heatmap, radar, ERP matrix, timeline and declared-target gap |
| Deep result widgets, ui/deep.js | deep-assessment-1 | Domain evidence, hypothesis references and action windows |
| Reports, reports.py and report_graphics.py | frozen report contract | RTL A4 pagination and vector graphics. No score calculation. |
| Checkout and receipt review, ui/orders.js | tariff snapshots, account/order states | Customer and admin controls |
| Operations and content, ui/operations.js | overview, published content and versioned writes | Counts and CMS |
| Consulting and teams | permission and stage responses | Consent and collaboration UI |
| Question bank and privacy | published revision and account request states | Audited privileged controls |

Preserve route/auth boundaries, cookie security, input validation, evidence identifiers and no-store private downloads when visual components change. Do not copy score formulas, model eligibility or SQL decisions into a presentation layer.
