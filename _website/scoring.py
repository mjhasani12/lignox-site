import json
import subprocess
from pathlib import Path


class ScanUnavailable(Exception):
    pass


def score(intake, answers):
    script = Path(__file__).with_name("scan.cjs")
    try:
        process = subprocess.run(
            ["node", str(script)],
            input=json.dumps({"intake": intake, "answers": answers}),
            capture_output=True, encoding="utf-8", timeout=5, check=True,
        )
        return json.loads(process.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        raise ScanUnavailable from None
