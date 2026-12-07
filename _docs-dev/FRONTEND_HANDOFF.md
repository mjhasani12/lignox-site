# Frontend handoff

Public templates/assets remain the current website. _website/ui holds the standalone RTL account shell, fetch wiring and styles. Hark can replace these assets using /openapi.json plus API_CONTRACT.md. Keep same-origin actions, password-manager metadata, loading/disabled actions, noindex and accessible notifications. Verification tokens arrive in fragment links and are removed from the URL before submission. The V3 preview remains a visual reference.

The new guest-capable assessment UI is at /account/scan.html. It consumes /api/v1/scan and performs server autosave, reload, review, completion and optional claim. Keep the public landing page and its original browser Scan as separate existing routes until an intentional cutover.
