"""Data access layer for password reset tokens (1-hour TTL, single-use)."""
from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

import backend.database as db


async def create_reset_token(user_id: str) -> str:
    """Generate and store a password reset token.

    Returns the token string. Token expires in 1 hour.
    """
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=1)
    await db.get_password_resets_collection().insert_one(
        {
            "token": token,
            "user_id": user_id,
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc),
        }
    )
    return token


async def get_reset_token(token: str) -> Optional[dict]:
    """Retrieve a reset token document. Does not check expiry."""
    return await db.get_password_resets_collection().find_one({"token": token})


async def delete_reset_token(token: str) -> None:
    """Delete a reset token (consumed or revoked)."""
    await db.get_password_resets_collection().delete_one({"token": token})
