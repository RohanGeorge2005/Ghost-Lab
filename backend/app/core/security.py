import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, InvalidHashError

from app.core.config import get_settings

_ph = PasswordHasher()
ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _ph.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against an Argon2id hash."""
    try:
        return _ph.verify(password_hash, plain_password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def create_access_token(
    subject: str,
    extra_claims: Optional[Dict[str, Any]] = None,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Create a signed JWT access token."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload: Dict[str, Any] = {
        "sub": subject,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "jti": secrets.token_hex(12),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.effective_secret_key, algorithm=ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Decode and validate a JWT access token. Returns None if invalid/expired."""
    settings = get_settings()
    try:
        return jwt.decode(token, settings.effective_secret_key, algorithms=[ALGORITHM])
    except jwt.PyJWTError:
        return None


def generate_room_code() -> str:
    """Generate a 6-digit numeric room code (100000-999999)."""
    return f"{secrets.randbelow(900000) + 100000}"


def normalize_room_code(code: str) -> str:
    """Normalize numeric room code (strip spaces/formatting) for consistent hashing."""
    return "".join(ch for ch in code.strip() if ch.isdigit())


def hash_room_code(code: str) -> str:
    """Hash a room code with HMAC-SHA256 using the app secret key."""
    settings = get_settings()
    normalized = normalize_room_code(code).encode("utf-8")
    key = settings.effective_secret_key.encode("utf-8")
    return hmac.new(key, normalized, hashlib.sha256).hexdigest()
