"""Run website regression tests with a disposable PostgreSQL 16 instance."""

import os
from pathlib import Path
import secrets
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "_website"


def check(args, **options):
    return subprocess.run(args, check=True, **options)


def wait_for_db(name):
    for _ in range(30):
        result = subprocess.run(
            ["docker", "exec", name, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        if result.returncode == 0:
            return
        time.sleep(1)
    raise RuntimeError("The disposable PostgreSQL instance did not start.")


def regressions():
    report_path = ROOT / "_tests/360/last-run.json"
    baseline_results = report_path.read_bytes()
    try:
        cases = sorted((ROOT / "_tests/360").glob("*.test.js"))
        cases.extend(sorted((APP / "tests").glob("*.test.cjs")))
        check(["node", "--test", *map(str, cases)], cwd=ROOT)
    finally:
        if report_path.read_bytes() != baseline_results:
            report_path.write_bytes(baseline_results)
    check([sys.executable, "_tools/linkcheck.py"], cwd=ROOT)


def database_tests():
    password = secrets.token_hex(24)
    name = "lignox-website-test-" + secrets.token_hex(6)
    container_env = dict(os.environ, POSTGRES_PASSWORD=password)
    check(
        ["docker", "run", "--rm", "-d", "--name", name,
         "-e", "POSTGRES_PASSWORD", "-e", "POSTGRES_DB=lignox_website",
         "-p", "127.0.0.1::5432", "postgres:16"],
        env=container_env, stdout=subprocess.DEVNULL,
    )
    try:
        wait_for_db(name)
        address = subprocess.check_output(["docker", "port", name, "5432/tcp"], text=True).strip()
        address = address.splitlines()[0]
        environment = dict(
            os.environ, WEBSITE_ENV="test", WEBSITE_ORIGIN="https://lignox-test.invalid",
            WEBSITE_DATABASE_URL=f"postgresql://postgres:{password}@{address}/lignox_website",
        )
        check([sys.executable, "-m", "pytest", "-q", *sys.argv[1:]], cwd=APP, env=environment)
    finally:
        subprocess.run(["docker", "stop", name], stdout=subprocess.DEVNULL, check=False)


if __name__ == "__main__":
    regressions()
    database_tests()
