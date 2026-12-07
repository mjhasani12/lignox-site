import json
import subprocess
from pathlib import Path


class ScanUnavailable(Exception):
    pass


def run_model(module, payload):
    script = Path(__file__).with_name(module)
    try:
        process = subprocess.run(
            ["node", str(script)],
            input=json.dumps(payload),
            capture_output=True, encoding="utf-8", timeout=5, check=True,
        )
        return json.loads(process.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        raise ScanUnavailable from None


def score(intake, answers):
    return run_model("scan.cjs", {"intake": intake, "answers": answers})


def score_deep(intake, answers, scan, patches=None):
    return run_model("deep.cjs", {"intake": intake, "answers": answers, "scan": scan, "patches": patches or {}})
