# Security

Argon2id, generic credential failure, hashed session and recovery tokens, per-origin write policy, private UI noindex/CSP and atomic login limits. Organization queries require membership. Password reset revokes sessions. TOTP is enrolled in a private CLI terminal and accepted once per time step. Keep TOTP field and database backups private. Encrypt production storage and backups, implement secret rotation and DB runtime/migration privilege separation, and configure trusted proxy/IP handling before exposure. No industrial DB configuration is used.
