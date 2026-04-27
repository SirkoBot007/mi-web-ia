"""JWT access token creation and validation.

Token format (HS256-signed):
  payload = { "sub": <user_id>, "role": <role>, "type": "access", "exp": <utc_timestamp> }

The ``type`` claim distinguishes access tokens from any future token types
(e.g. refresh tokens). Decode validates expiry, algorithm, type, and subject
presence -- returning ``None`` on any failure rather than raising, so callers
can treat a missing/invalid token uniformly.
"""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt

from backend.config import settings

logger = logging.getLogger(__name__)


def create_access_token(user_id: str, role: str, roles: Optional[list] = None) -> str:
    """Create a signed HS256 JWT with sub, role, roles, type="access", and exp claims."""
    if roles is None:
        roles = [role]
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    payload = {
        "sub": user_id,
        "role": role,
        "roles": roles,
        "type": "access",
        "exp": expires_at,
    }
    return jwt.encode(
        payload,
        settings.SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


def decode_access_token(token: str) -> Optional[dict]:
    """Decode and validate an access token.

    Returns dict with 'sub' (user_id) and 'role' on success, None on failure.
    """
    token_prefix = token[:8] if token else ""
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except jwt.ExpiredSignatureError:
        logger.warning("Expired JWT token prefix=%s...", token_prefix)
        return None
    except jwt.PyJWTError:
        logger.warning("Invalid JWT token prefix=%s...", token_prefix)
        return None

    if payload.get("type") != "access":
        logger.warning("JWT token has unexpected type=%s prefix=%s...", payload.get("type"), token_prefix)
        return None
    subject = payload.get("sub")
    if not isinstance(subject, str) or not subject:
        logger.warning("JWT token has invalid subject prefix=%s...", token_prefix)
        return None
    role = payload.get("role", "user")
    roles = payload.get("roles", [role])
    return {"sub": subject, "role": role, "roles": roles}
