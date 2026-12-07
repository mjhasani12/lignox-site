from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from ipaddress import ip_address
import socket
import ssl

from aiosmtpd.controller import Controller
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

from mail import deliver


def test_smtp_starts_tls_and_delivers_to_local_test_mailbox(tmp_path, monkeypatch):
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "LignoX synthetic SMTP")])
    now = datetime.now(timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(subject).issuer_name(subject)
            .public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now - timedelta(minutes=5)).not_valid_after(now + timedelta(minutes=30))
            .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ip_address("127.0.0.1"))]), False)
            .add_extension(x509.BasicConstraints(ca=True, path_length=0), True)
            .sign(key, hashes.SHA256()))
    certificate = tmp_path / "synthetic.pem"
    certificate.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    private_key = tmp_path / "synthetic.key"
    private_key.write_bytes(key.private_bytes(serialization.Encoding.PEM,
                            serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    server_tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    server_tls.load_cert_chain(certificate, private_key)
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        port = reservation.getsockname()[1]

    received = []

    class Mailbox:
        async def handle_DATA(self, server, session, envelope):  # SMTP hook contract
            received.append((session.ssl is not None, envelope.rcpt_tos, envelope.content))
            return "250 OK"

    server = Controller(Mailbox(), hostname="127.0.0.1", port=port,
                        tls_context=server_tls, require_starttls=True)
    server.start()
    try:
        monkeypatch.setenv("SSL_CERT_FILE", str(certificate))
        monkeypatch.setenv("WEBSITE_SMTP_HOST", "127.0.0.1")
        monkeypatch.setenv("WEBSITE_SMTP_PORT", str(port))
        monkeypatch.delenv("WEBSITE_SMTP_USER", raising=False)
        message = EmailMessage()
        message["From"] = "synthetic-sender@example.com"
        message["To"] = "synthetic-recipient@example.com"
        message["Subject"] = "Synthetic STARTTLS integration"
        message.set_content("Local delivery test.")
        deliver(message)
    finally:
        server.stop()
    assert len(received) == 1
    assert received[0][0]
    assert received[0][1] == ["synthetic-recipient@example.com"]
    assert b"Local delivery test." in received[0][2]
