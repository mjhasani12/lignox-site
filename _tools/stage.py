#!/usr/bin/env python3
"""Build a staging copy of the site for a GitHub Pages project subpath.

  python3 _tools/stage.py OUTDIR [/lignox-site-staging]

Copies the published files (skips .git and _* folders), rewrites root-absolute paths ("/assets/...", "/360/", href="/")
to the subpath, injects <meta name="lx-base"> for JS, sets noindex and drops CNAME. Production files are not touched.
"""
import os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.abspath(sys.argv[1])
base = (sys.argv[2] if len(sys.argv) > 2 else "/lignox-site-staging").rstrip("/")

if os.path.exists(out):
    for n in os.listdir(out):
        if n == ".git":
            continue
        p = os.path.join(out, n)
        shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
else:
    os.makedirs(out)

tops = []
for n in os.listdir(ROOT):
    if n.startswith((".", "_")) or n in ("CNAME", "node_modules"):
        continue
    tops.append(n)
    s, d = os.path.join(ROOT, n), os.path.join(out, n)
    shutil.copytree(s, d) if os.path.isdir(s) else shutil.copy2(s, d)

names = "|".join(re.escape(t) for t in sorted(tops, key=len, reverse=True))
pat = re.compile(r'(?<=["\'(,=\s])/(?=(?:' + names + r')(?:[/"\'?#),\s]|$))')
root_href = re.compile(r'(href|action)="/(?=["#?])')
n_files = 0
for dp, _, fs in os.walk(out):
    if "/.git" in dp:
        continue
    for f in fs:
        if not f.endswith((".html", ".css", ".js", ".json", ".webmanifest", ".xml", ".txt")):
            continue
        p = os.path.join(dp, f)
        if f.startswith("lx360") and f.endswith(".js"):
            continue  # these resolve paths at runtime via <meta name="lx-base">
        s = open(p, encoding="utf-8").read()
        s2 = pat.sub(base + "/", s)
        s2 = root_href.sub(lambda m: f'{m.group(1)}="{base}/', s2)
        if f.endswith(".html"):
            s2 = s2.replace("<head>", f'<head>\n<meta name="lx-base" content="{base}" />', 1)
            s2 = re.sub(r'<meta name="robots" content="[^"]*"', '<meta name="robots" content="noindex, nofollow"', s2)
        if f == "robots.txt":
            s2 = "User-agent: *\nDisallow: /\n"
        if s2 != s:
            open(p, "w", encoding="utf-8").write(s2)
            n_files += 1
open(os.path.join(out, ".nojekyll"), "w").close()
print(f"staged {len(tops)} entries to {out} (base {base}); rewrote {n_files} files")
