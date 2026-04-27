"""Admin service: token-based admin verification and delegated data queries."""
from __future__ import annotations

from backend.core.errors import AuthenticationError, AuthorizationError
from backend.dal import admin as dal_admin
from backend.models.responses import PaginatedResponse, StatsResponse
from backend.services import auth_service


async def verify_admin(token: str) -> str:
    """Validate session and check admin role. Returns user_id."""
    user_response = await auth_service.get_current_user(token)
    if not user_response:
        raise AuthenticationError("Not authenticated")
    if "admin" not in user_response.roles:
        raise AuthorizationError("Not authorized")
    return user_response.user_id


async def get_stats() -> StatsResponse:
    """Get CRM system statistics."""
    return await dal_admin.get_stats()


async def get_paginated_users(
    search: str, page: int, limit: int
) -> PaginatedResponse:
    """Delegate paginated user listing to DAL (password_hash excluded)."""
    return await dal_admin.get_paginated_users(search, page, limit)
