from getpass import getpass

import pyotp
from pydantic import EmailStr, TypeAdapter

from db import connect
from main import audit, hasher
import mfa


def create_admin():
    email = TypeAdapter(EmailStr).validate_python(input("Admin email: ")).lower()
    password = getpass("Password (at least 16 characters): ")
    if not 16 <= len(password) <= 128 or password != getpass("Repeat password: "):
        raise SystemExit("Passwords must match and contain 16–128 characters.")
    secret = pyotp.random_base32()
    encrypted = mfa.store(secret)
    generator = pyotp.TOTP(secret)
    print("Enter this key in your authenticator app from a private terminal:", secret)
    if not generator.verify(getpass("Confirm current authenticator code: ")):
        raise SystemExit("Authenticator verification failed.")
    with connect() as db:
        account = db.execute("""
            INSERT INTO accounts (email,password_hash,verified_at,role,mfa_secret)
            VALUES (%s,%s,now(),'super_admin',%s) RETURNING id
        """, (email, hasher.hash(password), encrypted)).fetchone()
        audit(db, "admin_created", account["id"])


if __name__ == "__main__":
    create_admin()
