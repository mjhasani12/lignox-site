import argparse
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser(description="Encode the owner-supplied LignoX film outside Git.")
parser.add_argument("source", type=Path)
parser.add_argument("destination", type=Path)
parser.add_argument("--ffmpeg", default="ffmpeg")
options = parser.parse_args()
options.destination.mkdir(parents=True, exist_ok=True)
for width, height, bitrate in ((854, 480, "80k"), (1280, 720, "96k")):
    target = options.destination / f"overview-{height}.mp4"
    if target.exists() or options.source.resolve() == target.resolve():
        raise SystemExit(f"Use a fresh destination: {target}")
    subprocess.run([options.ffmpeg, "-nostdin", "-v", "error", "-n", "-i", str(options.source),
                    "-map", "0:v:0", "-map", "0:a:0", "-vf", f"scale={width}:-2",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "26",
                    "-c:a", "aac", "-b:a", bitrate, "-movflags", "+faststart", str(target)], check=True)
