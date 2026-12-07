# Security

Argon2id, generic credential failure, hashed session and recovery tokens, per-origin write policy, private UI noindex/CSP and atomic login limits. Organization queries require membership. Password reset revokes sessions. TOTP is enrolled in a private CLI terminal and accepted once per time step. Keep TOTP field and database backups private. Encrypt production storage and backups, implement secret rotation and DB runtime/migration privilege separation, and configure trusted proxy/IP handling before exposure. No industrial DB configuration is used.

Receipt bodies are streamed with a 5 MiB cap. PNG/JPEG are decoded with a pixel cap, normalized to static JPEG and served as private no-store attachments to MFA-authenticated admins. Activation codes are scoped to owner and order with hashed storage and expiry.

Configure WEBSITE_MFA_KEYS (independent Fernet key list) in Staging and Production before administrator enrollment. Production-like environments reject unencrypted MFA secrets. The refreshed pip-audit had no known Python dependency vulnerabilities at test time.

Erase approved customer accounts only after applicable financial retention review. The API blocks verified/active or in-review payments and shared organizations pending transfer. Delete eligible customer data and withhold affected group releases transactionally. CLI retention.py defaults to dry run and targets only expired sessions, links, counters and guest records.

## Hark Staging checks

HTTPS uses a local CA. The isolated API runs as website_runtime, with no CREATE on public and no write access to website_migrations. Migration and runtime credentials are injected only into the respective services. MFA enrollment is encrypted with a separate key. Unauthenticated receipt access was denied during the end-to-end payment test. Production hosting hardening and independent penetration testing remain outside this design handoff.
