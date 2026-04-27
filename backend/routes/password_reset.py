"""Password reset routes: request a reset token and consume it to set a new password."""
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field, field_validator

from backend.auth import hash_password_async
from backend.core.jwt_tokens import create_access_token
from backend.dal import password_resets as dal_resets
from backend.dal import users as dal_users
from backend.rate_limit import limiter

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["auth"])


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=1)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def password_complexity(cls, v: str) -> str:
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not any(c.islower() for c in v):
            raise ValueError("Password must contain at least one lowercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one digit")
        return v


@router.post("/forgot-password")
@limiter.limit("5/minute")
async def forgot_password(request: Request, body: ForgotPasswordRequest):
    """Request a password reset link.

    Always returns 200 regardless of whether the email exists, to avoid
    leaking which emails are registered. When the user exists, a reset
    token is generated and logged (stub — replace the log with an actual
    email send in production).
    """
    user = await dal_users.get_user_by_email(body.email)
    if user:
        token = await dal_resets.create_reset_token(user["user_id"])
        # STUB: Log the token at DEBUG level instead of sending an email.
        # Remixers should replace this with their email provider (Resend, SES, SendGrid, etc.).
        # WARNING: Do not use logger.info for tokens — they would appear in production logs.
        # STUB: Replace with actual email send in production.
        # Token intentionally NOT logged — send via email provider instead.
        logger.info("Password reset requested for %s", body.email)

    return {"message": "If that email is registered, a reset link has been sent"}


@router.post("/reset-password")
@limiter.limit("5/minute")
async def reset_password(request: Request, body: ResetPasswordRequest):
    """Reset password using a valid token.

    Validates the token exists and hasn't expired, updates the user's
    password, then deletes the token so it can't be reused.
    """
    record = await dal_resets.get_reset_token(body.token)
    if not record:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")

    # Check expiry — the TTL index handles eventual cleanup, but there is a
    # delay of up to 60s. This check provides immediate enforcement.
    expires_at = record["expires_at"]
    if hasattr(expires_at, "tzinfo") and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        await dal_resets.delete_reset_token(body.token)
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")

    user = await dal_users.get_user_by_id(record["user_id"])
    if not user:
        await dal_resets.delete_reset_token(body.token)
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")

    new_hash = await hash_password_async(body.password)
    await dal_users.update_password(user["user_id"], new_hash)
    await dal_resets.delete_reset_token(body.token)

    # Return a JWT so the user is auto-logged-in after reset
    role = user.get("role", "user")
    roles = user.get("roles", [role])
    token = create_access_token(user["user_id"], role, roles)
    return {
        "message": "Password has been reset",
        "access_token": token,
        "token_type": "bearer",
    }
