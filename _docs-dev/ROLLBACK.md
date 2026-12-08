# Rollback

Follow [the current rollback runbook](PRODUCTION_RUNBOOK.md#پایش-backup-و-rollback) for the application, static release, DNS approval, and isolated data recovery. Keep the current database intact for a compatible application rollback. For an incompatible release or data incident, restore to a fresh isolated database and reconcile post-backup writes before promotion.

The pre-v2 GitHub Pages snapshot remains available as `pre-v2-backup` (`b7a720239434d702da84575d98e7cacd467640e8`) for historical static recovery. It does not contain website database records.
