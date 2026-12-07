# Backup and restore

Before branch creation, git bundle create lignox-pre-p0.bundle --all captured the clean audited clone. git bundle verify passed. Restored a mirror, compared every ref and ran git fsck --full successfully. The bundle stays in the work directory. To recover, clone --mirror from the bundle into a fresh path and verify refs plus fsck.

For PostgreSQL keep encrypted pg_dump backups plus private files and independently managed configuration. Restore only to a fresh isolated database and exercise health and tenant tests before declaring recovery. Roll back application by deploying the prior Release commit after considering schema compatibility. PostgreSQL restore acceptance remains pending.

Local PostgreSQL recovery smoke passed. A custom-format pg_dump was restored into a fresh development database. The source and restored copies both contained two migration records and one completed synthetic Scan. The temporary restore database and dump were removed after verification. Hosted and encrypted recovery remain pending.
