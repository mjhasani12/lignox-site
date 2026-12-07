"""Encrypted backups for the dedicated website PostgreSQL Compose service."""

import argparse
import base64
import os
from pathlib import Path
import re
import secrets
import subprocess
from tempfile import TemporaryFile

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

MAGIC = b"LXPG1\n"
NONCE_LEN = 12
TAG_LEN = 16
CHUNK = 1024 * 1024
PROJECT = re.compile(r"lignox-website-[a-z][a-z0-9-]{0,40}")
RESTORE_DB = re.compile(r"website_restore_[a-z0-9]{6,24}")


def load_key():
    key = base64.b64decode(os.environ["WEBSITE_BACKUP_KEY"], altchars=b"-_", validate=True)
    if len(key) != 32:
        raise ValueError("Use a separate 32-byte backup key.")
    return key


def chunks(stream, length=None):
    remaining = length
    while remaining is None or remaining:
        read_length = CHUNK if remaining is None else min(CHUNK, remaining)
        data = stream.read(read_length)
        if not data:
            if remaining:
                raise ValueError("Archive was truncated.")
            return
        yield data
        if remaining is not None:
            remaining -= len(data)


def encrypt(source, target, key):
    nonce = secrets.token_bytes(NONCE_LEN)
    cipher = Cipher(algorithms.AES(key), modes.GCM(nonce)).encryptor()
    cipher.authenticate_additional_data(MAGIC)
    target.write(MAGIC + nonce)
    for data in chunks(source):
        target.write(cipher.update(data))
    target.write(cipher.finalize() + cipher.tag)


def decrypt(source, target, key):
    if source.read(len(MAGIC)) != MAGIC:
        raise ValueError("Unsupported backup.")
    nonce = source.read(NONCE_LEN)
    start = source.tell()
    source.seek(-TAG_LEN, os.SEEK_END)
    end = source.tell()
    if end <= start:
        raise ValueError("Archive was truncated.")
    cipher = Cipher(algorithms.AES(key), modes.GCM(nonce, source.read(TAG_LEN))).decryptor()
    cipher.authenticate_additional_data(MAGIC)
    source.seek(start)
    for data in chunks(source, end - start):
        target.write(cipher.update(data))
    target.write(cipher.finalize())


def postgres(project):
    if not PROJECT.fullmatch(project):
        raise ValueError("Specify a LignoX website Compose project.")
    container = project + "-db-1"
    metadata = subprocess.check_output(
        ["docker", "inspect", "--format",
         '{{index .Config.Labels "com.docker.compose.project"}}/{{index .Config.Labels "com.docker.compose.service"}}',
         container], text=True,
    ).strip()
    if metadata != project + "/db":
        raise ValueError("Container is not the expected website PostgreSQL service.")
    return ["docker", "exec", "-i", container]


def backup(project, archive: Path):
    command = postgres(project)
    key = load_key()
    # Make the final name visible only after a wholly successful dump, without overwriting.
    scratch = archive.with_name(archive.name + "." + secrets.token_hex(8) + ".partial")
    try:
        with scratch.open("xb") as target, subprocess.Popen(
            [*command, "pg_dump", "-U", "website", "-d", "lignox_website", "-Fc"],
            stdout=subprocess.PIPE,
        ) as process:
            encrypt(process.stdout, target, key)
            if process.wait():
                raise RuntimeError("PostgreSQL backup did not complete.")
        os.link(scratch, archive)
    finally:
        scratch.unlink(missing_ok=True)


def restore_test(project, archive: Path, database):
    if not RESTORE_DB.fullmatch(database):
        raise ValueError("Restore requires a new website_restore_<random> database.")
    command = postgres(project)
    key = load_key()
    # Never pipe unauthenticated backup contents to PostgreSQL.
    with archive.open("rb") as source, TemporaryFile() as verified:
        decrypt(source, verified, key)
        verified.seek(0)
        subprocess.run([*command, "createdb", "-U", "website", database], check=True)
        subprocess.run([*command, "pg_restore", "-U", "website", "-d", database,
                        "--no-owner", "--no-privileges", "--single-transaction",
                        "--exit-on-error"], stdin=verified, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project")
    parser.add_argument("archive", type=Path)
    parser.add_argument("--restore-test-db", metavar="NEW_DATABASE")
    options = parser.parse_args()
    if options.restore_test_db:
        restore_test(options.project, options.archive, options.restore_test_db)
    else:
        backup(options.project, options.archive)


if __name__ == "__main__":
    main()
