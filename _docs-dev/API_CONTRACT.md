# API v1

The service publishes its schema at /openapi.json. Writes require the configured Origin. Authentication uses an HttpOnly, SameSite=Lax session cookie with Secure on HTTPS.

- GET /api/v1/health verifies database schema access.
- POST /api/v1/auth/register and /verification/request accept email and return 202. POST /verify accepts token and new password.
- POST /api/v1/auth/login accepts email, password and optional admin otp. GET /me reads the current identity. POST /logout optionally takes all_devices=true.
- POST /api/v1/auth/password/request accepts email. POST /password/reset accepts token and new password and revokes existing sessions.
- GET and POST /api/v1/organizations list and create. GET /organizations/{id} requires membership. List pagination accepts limit and offset.
- GET /api/v1/admin/access requires verified admin login with TOTP.
- Error bodies use detail codes. Typical statuses are 400 for invalid/expired tokens, 401 for denied identity, 403 for wrong Origin or role, 404 for inaccessible organizations, 422 for invalid input, 429 for throttling and 503 when mail or DB configuration is unavailable.
