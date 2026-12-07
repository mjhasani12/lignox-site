import os

from cryptography.fernet import Fernet, InvalidToken, MultiFernet

PREFIX = "fernet:v1:"


def store(secret):
    if os.getenv("WEBSITE_MFA_KEYS"):
        return PREFIX + keyring().encrypt(secret.encode("ascii")).decode("ascii")
    if os.getenv("WEBSITE_ENV", "development") == "development":
        return secret
    raise RuntimeError("Configure WEBSITE_MFA_KEYS before enrolling an administrator.")


def keyring():
    return MultiFernet([
        Fernet(item.strip().encode("ascii")) for item in os.environ["WEBSITE_MFA_KEYS"].split(",")
    ])


def load(value):
    if value.startswith(PREFIX):
        try:
            return keyring().decrypt(value.removeprefix(PREFIX).encode("ascii")).decode("ascii")
        except (InvalidToken, KeyError, ValueError):
            return None
    if os.getenv("WEBSITE_ENV", "development") in {"development", "test"}:
        return value
    return None
