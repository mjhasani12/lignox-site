from io import BytesIO

import pytest
from cryptography.exceptions import InvalidTag

from backup import decrypt, encrypt


def test_backup_encryption_roundtrip_and_integrity():
    source = b"synthetic backup\n" * 100000
    key = bytes(32)
    archive = BytesIO()
    encrypt(BytesIO(source), archive, key)
    assert source[:64] not in archive.getvalue()
    target = BytesIO()
    decrypt(BytesIO(archive.getvalue()), target, key)
    assert target.getvalue() == source
    with pytest.raises(InvalidTag):
        decrypt(BytesIO(archive.getvalue()[:-1] + bytes([archive.getvalue()[-1] ^ 1])),
                BytesIO(), key)
    with pytest.raises(InvalidTag):
        decrypt(BytesIO(archive.getvalue()), BytesIO(), bytes([1]) * 32)
