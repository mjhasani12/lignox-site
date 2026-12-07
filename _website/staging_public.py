"""Export the tracked public site from Git without exporting the application or secrets."""

import argparse
from io import BytesIO
from pathlib import Path, PurePosixPath
import subprocess
from zipfile import ZipFile

ROOT_FILES = {"index.html", "404.html", "favicon.ico", "apple-touch-icon.png",
              "site.webmanifest", "sitemap.xml", "robots.txt"}
PUBLIC_SUFFIXES = {".html", ".js", ".css", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif",
                   ".ico", ".svg", ".woff", ".woff2", ".ttf", ".json", ".txt", ".xml",
                   ".webmanifest", ".mp4", ".webm", ".pdf", ".glb", ".gltf", ".usdz", ".bin"}


def export(destination: Path, ref):
    listing = subprocess.check_output(
        ["git", "ls-tree", "-r", "--name-only", "-z", ref, "--"], text=True, encoding="utf-8"
    ).split("\0")
    roots = {
        entry.split("/")[0] for entry in listing
        if entry.count("/") == 1 and entry.endswith("/index.html")
        and not entry.startswith((".", "_"))
    }
    roots.add("assets")
    top_level = {entry for entry in listing if "/" not in entry and (
        entry in ROOT_FILES or entry.endswith((".png", ".webp", ".jpg", ".jpeg"))
    )}
    command = ["git", "archive", "--format=zip", ref, "--", *sorted(roots | top_level)]
    raw = subprocess.check_output(command)
    destination.mkdir(parents=True, exist_ok=False)
    with ZipFile(BytesIO(raw)) as archive:
        for record in archive.infolist():
            parts = PurePosixPath(record.filename).parts
            if (not parts or any(part in (".", "..") or part.startswith(".") for part in parts)
                    or record.is_dir() or PurePosixPath(record.filename).suffix not in PUBLIC_SUFFIXES):
                continue
            if parts[0] not in roots and record.filename not in top_level:
                continue
            if (record.external_attr >> 16) & 0o170000 == 0o120000:
                raise ValueError(f"Unexpected public symlink: {record.filename}")
            target = destination.joinpath(*parts)
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(record) as source, target.open("xb") as file:
                while data := source.read(1024 * 1024):
                    file.write(data)
    (destination / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--ref", default="HEAD")
    args = parser.parse_args()
    export(args.destination, args.ref)
