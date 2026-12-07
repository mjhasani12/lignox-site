# Interaction states and accessibility boundaries

| Flow | Waiting | Empty and unavailable | Success | Recovery |
|---|---|---|---|---|
| Identity | Disable submit while the account API responds | Account form, recovery form, email setup pending | Verified session or link request accepted | Expired link, bad credentials, throttle, missing SMTP or session |
| Scan / Deep | Pending answer or completion, revision locked during request | New draft, no eligible Scan, no entitlement, no evidence | Server-saved response, immutable result, private PDF | Revision conflict, reload latest state, network retry, denied report |
| Deep checkout | Receipt submission, administrator review, activation pending | No tariff, qualifying Scan or order | Approved order, code redeemed, Deep available | Stale tariff, file type/size/error, rejected receipt, expired or reused code |
| Consulting | Contact permission and service request in flight | No request, closed queue, revoked permission | Submitted, contacted, scheduled or closed | Invalid schedule, withdrawal, conflicting state |
| Teams | Invitation, consent or aggregate read in flight | No membership, insufficient evidence, collecting, revoked release | Accepted invite or eligible published aggregate | Wrong email, expired/reused invitation, denied membership |
| Control Center | Privileged request pending | No receipts/account items/bank edits/content or qualifying market release | Auditable state change | MFA required, revision conflict, retention/ownership exception |

Maintain labels, keyboard navigation, focus visibility and live notifications. The reports display unavailable metric values explicitly. Components rendering user-generated and provider-generated text must treat it as data, and chart tooltips must obey the CSP. Continue verification with responsive and assistive-technology testing after replacing these screens.
