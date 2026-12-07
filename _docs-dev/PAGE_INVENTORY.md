# Website route inventory

Maintained inventory for design integration. Public pages remain available as tracked static pages. Website service routes are available in isolated Staging.

## Public pages

| Route | Current source |
|---|---|
| /360/ | 360/index.html |
| /360/report/ | 360/report/index.html |
| /3d-ar/ | 3d-ar/index.html |
| /about/ | about/index.html |
| /aeis/ | aeis/index.html |
| /agents/ | agents/index.html |
| /ai/ | ai/index.html |
| /communication/ | communication/index.html |
| /consulting/ | consulting/index.html |
| /contact/ | contact/index.html |
| /design-engine/ | design-engine/index.html |
| /docs/demo/ | docs/demo/index.html |
| /docs/ | docs/index.html |
| /features/ | features/index.html |
| /hr/ | hr/index.html |
| / | index.html |
| /manufacturing-dashboard/ | manufacturing-dashboard/index.html |
| /material-planning/ | material-planning/index.html |
| /order-management/ | order-management/index.html |
| /outsourcing/ | outsourcing/index.html |
| /print-templates/ | print-templates/index.html |
| /privacy/ | privacy/index.html |
| /product-engineering/ | product-engineering/index.html |
| /production-control/ | production-control/index.html |
| /production-planning/ | production-planning/index.html |
| /projects-time/ | projects-time/index.html |
| /resources/do-i-need-erp/ | resources/do-i-need-erp/index.html |
| /resources/erp-mes-aps-bi/ | resources/erp-mes-aps-bi/index.html |
| /resources/ | resources/index.html |
| /resources/organizational-diagnosis/ | resources/organizational-diagnosis/index.html |
| /sales/ | sales/index.html |
| /security/ | security/index.html |
| /shop-floor-display/ | shop-floor-display/index.html |
| /technical-documents/ | technical-documents/index.html |
| /warehouse/ | warehouse/index.html |
| /workflow/ | workflow/index.html |

## Website service screens

| Route | Audience and main flow |
|---|---|
| /account/ | Public signup link request, confirm link and set password, login and admin TOTP, recovery. Authenticated organization list/create, change password, logout and logout all. |
| /account/organization.html | Member profile view and owner profile edit. |
| /account/scan.html | Guest or customer intake, adaptive answering, save, resume, review, completion, result, private PDF, claim, email, personal association, market consent and briefing. |
| /account/orders.html | Verified owner creates a Deep order from a completed Scan, submits a receipt, views review status and consumes the issued activation code. |
| /account/deep.html | Activated customer starts, resumes and completes specialized questions. Online report and private PDF. |
| /account/consulting.html | Customer requests consultation, selects associated Scan, sees scheduled meeting and withdraws request-specific consent. |
| /account/teams.html | Organization invitations, member management, owner transfer, round agreement, contributions, aggregate results and personal history. |
| /account/privacy-tools.html | Customer requests and withdraws verified account erasure. |
| /account/content.html | Published content list and item by slug. |
| /account/control.html | MFA administrator tariff, private receipt checks, payment approval/rejection and activation issuance. |
| /account/consulting-control.html | MFA administrator consent-bound consulting queue, status and scheduling. |
| /account/operations.html | MFA administrator operation counts, account suspension, organization list, market releases and CMS. |
| /account/bank.html | MFA administrator edits Deep question text, help and weights with a versioned publish. |
| /account/erasure-control.html | MFA administrator approved removal of an eligible requested account. |
| /openapi.json | Machine-readable API operation and schema inventory. |

The static /360/ remains the original public client-side implementation. /account/scan.html exercises the server-backed flow. Public cutover remains subject to deployment approval.
