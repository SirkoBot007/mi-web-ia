"""Helper to extract Bearer tokens from incoming request headers."""
from __future__ import annotations

from fastapi import HTTPException, Request


def extract_bearer_token(request: Request) -> str:
    """Extract Bearer token from the Authorization header.

    Raises HTTPException(401) if the header is missing or malformed.
    """
    auth_header = request.headers.get("authorization", "")
    scheme, _, token = auth_header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return token
