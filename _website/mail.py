import hashlib
import os
import smtplib
import ssl
import time
from email.message import EmailMessage
from uuid import uuid4

from cryptography.fernet import Fernet, InvalidToken, MultiFernet
from psycopg import Error as DatabaseError

from db import connect
from reports import scan_report


def keys():
    return MultiFernet([
        Fernet(key.strip().encode("ascii"))
        for key in os.environ["WEBSITE_MAIL_KEYS"].split(",")
    ])


def configured():
    return all(os.getenv(name) for name in (
        "WEBSITE_SMTP_HOST", "WEBSITE_SMTP_FROM", "WEBSITE_MAIL_KEYS"
    ))


def enqueue_identity(db, account_id, purpose, token):
    encrypted = keys().encrypt(token.encode("ascii"))
    db.execute("""
        INSERT INTO mail_jobs (kind,account_id,encrypted_body,expires_at)
        VALUES (%s,%s,%s,now()+interval '30 minutes')
    """, (purpose, account_id, encrypted))


def enqueue_report(db, account_id, assessment_id):
    db.execute("""
        INSERT INTO mail_jobs (kind,account_id,assessment_id,expires_at)
        VALUES ('scan_report',%s,%s,now()+interval '24 hours')
        ON CONFLICT DO NOTHING
    """, (account_id, assessment_id))


def enqueue_activation(db, account_id, order_id, code):
    db.execute("""
        UPDATE mail_jobs SET state='expired',encrypted_body=NULL,lease=NULL
        WHERE order_id=%s AND kind='deep_activation' AND state='queued'
    """, (order_id,))
    db.execute("""
        INSERT INTO mail_jobs (kind,account_id,order_id,encrypted_body,expires_at)
        VALUES ('deep_activation',%s,%s,%s,now()+interval '7 days')
    """, (account_id, order_id, keys().encrypt(code.encode("ascii"))))


def claim_job():
    lease = uuid4()
    with connect() as db:
        db.execute("""
            UPDATE mail_jobs SET state='expired', encrypted_body=NULL, lease=NULL
            WHERE state IN ('queued','sending') AND expires_at <= now()
                AND next_attempt_at <= now()
        """)
        return db.execute("""
            WITH candidate AS (
                SELECT id FROM mail_jobs
                WHERE state IN ('queued','sending') AND next_attempt_at <= now()
                    AND expires_at > now()
                ORDER BY next_attempt_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
            )
            UPDATE mail_jobs j SET state='sending', attempts=attempts+1,
                next_attempt_at=now()+interval '2 minutes', lease=%s
            FROM candidate WHERE j.id=candidate.id
            RETURNING j.*
        """, (lease,)).fetchone()


def build_message(job):
    kind = job["kind"]
    with connect() as db:
        account = db.execute("SELECT email FROM accounts WHERE id=%s AND suspended_at IS NULL", (job["account_id"],)).fetchone()
        if not account:
            return None
        if kind == "scan_report":
            assessment = db.execute("""
                SELECT * FROM scan_assessments
                WHERE id=%s AND account_id=%s AND completed_at IS NOT NULL
            """, (job["assessment_id"], job["account_id"])).fetchone()
            if not assessment:
                return None
        if kind == "deep_activation":
            code = keys().decrypt(job["encrypted_body"]).decode("ascii")
            matched = db.execute("""
                SELECT 1 FROM deep_orders WHERE id=%s AND account_id=%s AND status='approved'
                  AND activation_hash=%s AND activation_expires>now()
            """, (job["order_id"], job["account_id"], hashlib.sha256(code.encode()).digest())).fetchone()
            if not matched:
                return None

    sender = os.environ["WEBSITE_SMTP_FROM"]
    message = EmailMessage()
    message["From"] = sender
    message["To"] = account["email"]
    message["Message-ID"] = f"<{job['id']}@mail.lignox.ir>"
    if kind == "scan_report":
        message["Subject"] = "گزارش عارضه‌یابی لیگنوکس"
        message.set_content("نسخه PDF گزارش Scan در پیوست این پیام قرار دارد.")
        message.add_attachment(scan_report(assessment), maintype="application", subtype="pdf",
                               filename="lignox-scan.pdf")
    elif kind == "deep_activation":
        origin = os.environ.get("WEBSITE_ORIGIN", "http://localhost:8000").rstrip("/")
        message["Subject"] = "کد فعال‌سازی LignoX 360 Deep"
        message.set_content(f"کد یک‌بارمصرف: {code}\nبرای ثبت کد: {origin}/account/orders.html")
    else:
        token = keys().decrypt(job["encrypted_body"]).decode("ascii")
        origin = os.environ.get("WEBSITE_ORIGIN", "http://localhost:8000").rstrip("/")
        message["Subject"] = "تأیید حساب لیگنوکس" if kind == "verify" else "بازیابی حساب لیگنوکس"
        message.set_content(f"{origin}/account/#{kind}={token}")
    return message


def deliver(message):
    with smtplib.SMTP(os.environ["WEBSITE_SMTP_HOST"],
                      int(os.getenv("WEBSITE_SMTP_PORT", "587")), timeout=8) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        if os.getenv("WEBSITE_SMTP_USER"):
            smtp.login(os.environ["WEBSITE_SMTP_USER"], os.environ["WEBSITE_SMTP_PASSWORD"])
        smtp.send_message(message)


def process_one():
    if not configured():
        return False
    job = claim_job()
    if not job:
        return False
    try:
        message = build_message(job)
        if message:
            deliver(message)
        state = "sent" if message else "failed"
    except (OSError, smtplib.SMTPException):
        state = "queued" if job["attempts"] < 5 else "failed"
    except (ValueError, KeyError, InvalidToken):
        state = "failed"
    delay = 15 * (2 ** min(job["attempts"], 5))
    with connect() as db:
        db.execute("""
            UPDATE mail_jobs SET state=%s, lease=NULL,
                encrypted_body=CASE WHEN %s='queued' THEN encrypted_body ELSE NULL END,
                next_attempt_at=now()+%s*interval '1 second'
            WHERE id=%s AND lease=%s
        """, (state, state, delay, job["id"], job["lease"]))
    return True


if __name__ == "__main__":
    while True:
        try:
            if not process_one():
                time.sleep(3)
        except DatabaseError:
            time.sleep(5)
