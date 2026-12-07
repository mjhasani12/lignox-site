# Website database

See _website/migrations/001_identity.sql. website_migrations records immutable SQL filenames. accounts stores unique normalized email, Argon2id hash and admin MFA state. sessions and identity_tokens store token digests and expiry. organizations and memberships use UUIDs and FK constraints. audit_events records event type and actor only. request_limits provides atomic per-peer/account counters. All child lookups must apply membership or explicit site-admin authorization.

scan_assessments stores guest digest or account FK, intake and answer JSON, monotonic revision, scoring fingerprint and immutable final result. See 002_scan.sql.

003_mail.sql adds a PostgreSQL outbox. Identity payloads are encrypted with an external key and cleared after terminal status. Report messages reference an immutable assessment.

005_commerce.sql adds a configurable Deep tariff and one order per owned completed Scan. Orders snapshot the amount and instructions, store normalized private receipts, and record review and activation transitions. Only the activation digest is persisted.

006_deep_assessments.sql creates a one-to-one assessment for an activated order, with model fingerprint, answer state, revision, completion time and immutable result.

007_consulting.sql persists requests, versioned permission, withdrawal marker, scheduling and status events.

008_admin_content.sql adds account suspension and version-checked plain-text CMS records.

009_team_assessment.sql stores invitation digests, organization rounds and response links. A membership removal deletes that member's contribution links and freezes previously released aggregates.

010_analytics.sql adds organization history links, explicit market consent/withdrawal and frozen quarter releases.

011_deep_bank_revisions.sql stores immutable operator releases and a pinned revision on each Deep draft.

012_activation_mail.sql links encrypted activation outbox messages to the order. The worker rechecks order ownership, current digest and expiry.

014_erasure.sql tracks reviewed or withdrawn erasure requests. The approved request retains status but no account FK.
