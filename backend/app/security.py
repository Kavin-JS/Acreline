import base64
import hashlib
import secrets
from collections import defaultdict, deque
from datetime import datetime, timezone
from time import monotonic

import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from cryptography.fernet import Fernet
from fastapi import HTTPException, Request

from .config import settings

_ph = PasswordHasher()
DUMMY_HASH = _ph.hash("not-a-real-password")


def hash_password(p: str) -> str:
    return _ph.hash(p)


def verify_password(h: str, p: str) -> bool:
    try:
        return _ph.verify(h, p)
    except (VerifyMismatchError, InvalidHashError):
        return False


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(t: str) -> str:
    return hashlib.sha256(t.encode()).hexdigest()


def aware(dt: datetime | None) -> datetime | None:
    if dt is not None and dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _fernet() -> Fernet:
    key = base64.urlsafe_b64encode(hashlib.sha256(settings.mfa_encryption_key.encode()).digest())
    return Fernet(key)


def encrypt_secret(s: str) -> str:
    return _fernet().encrypt(s.encode()).decode()


def decrypt_secret(s: str) -> str:
    return _fernet().decrypt(s.encode()).decode()


def verify_totp(secret: str, code: str) -> bool:
    return bool(code) and pyotp.TOTP(secret).verify(code.strip(), valid_window=1)


_hits: dict[str, deque] = defaultdict(deque)


def client_ip(request: Request) -> str:
    """The caller's address. Behind N trusted proxies the real client is the Nth entry from the RIGHT of
    X-Forwarded-For: everything to its left was supplied by the client and can be forged."""
    peer = request.client.host if request.client else "unknown"
    hops = settings.trusted_proxy_hops
    if hops <= 0:
        return peer
    parts = [x.strip() for x in request.headers.get("x-forwarded-for", "").split(",") if x.strip()]
    return parts[-hops] if len(parts) >= hops else peer


def rate_limit(request: Request, bucket: str, limit: int, window_seconds: int, extra: str = "") -> None:
    """Simple in-memory limiter (fine for one instance; use Redis if you scale out)."""
    key = f"{bucket}:{client_ip(request)}:{extra}"
    q = _hits[key]
    t = monotonic()
    while q and t - q[0] > window_seconds:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "Too many attempts. Please wait a few minutes and try again.")
    q.append(t)
