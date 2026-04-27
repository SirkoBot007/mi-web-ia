"""FastAPI dependencies for authentication and RBAC."""
from __future__ import annotations

from fastapi import Depends, HTTPException, Request

from backend.routes.auth_helpers import extract_bearer_token
from backend.services.auth_service import get_current_user
from backend.models.responses import UserResponse


async def get_current_user_dep(request: Request) -> UserResponse:
    """Validate Bearer token and return the current user."""
    try:
        token = extract_bearer_token(request)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Not authenticated")
    user = await get_current_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user


async def require_admin(
    current_user: UserResponse = Depends(get_current_user_dep),
) -> UserResponse:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


async def require_manager(
    current_user: UserResponse = Depends(get_current_user_dep),
) -> UserResponse:
    if current_user.role not in ("admin", "manager"):
        raise HTTPException(status_code=403, detail="Manager or admin access required")
    return current_user
