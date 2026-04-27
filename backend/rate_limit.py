"""Shared rate limiter instance.

Import this in route modules to apply per-endpoint limits. The limiter is
configured once here; server.py attaches it to the FastAPI app and registers
the error handler.

Set RATELIMIT_ENABLED=false in .env to disable (useful for testing).
"""
from __future__ import annotations

from slowapi import Limiter
from slowapi.util import get_remote_address

from backend.config import settings

limiter = Limiter(
    key_func=get_remote_address,
    enabled=settings.RATELIMIT_ENABLED,
)
