# Rollback

Pre-v2 production state is tagged **`pre-v2-backup`** (commit `b7a720239434d702da84575d98e7cacd467640e8`) on GitHub.

Fast rollback (keeps history, recommended):
```bash
git clone https://github.com/mjhasani12/lignox-site.git && cd lignox-site
git revert --no-edit -m 1 <v2-merge-commit>      # or: git revert --no-edit <first>^..<last> for a fast-forward merge
git push origin main
```
Emergency rollback (rewrites main to the backup tag):
```bash
git push --force origin pre-v2-backup^{commit}:refs/heads/main
```
GitHub Pages redeploys within a few minutes. CNAME is identical in both states, so the domain is unaffected. Visitors' 360 answers live only in their own browsers; rollback loses no server data (there is none).
