"""Admin dashboard routes: system stats and user management (admin only)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, Request

from backend.core.errors import AppError, AuthenticationError, AuthorizationError
from backend.routes.auth_helpers import extract_bearer_token
from backend.services import admin_service

router = APIRouter(prefix="/api/admin", tags=["admin"])


async def _require_admin(request: Request) -> None:
    token = extract_bearer_token(request)
    try:
        await admin_service.verify_admin(token)
    except AuthenticationError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    except AuthorizationError:
        raise HTTPException(status_code=403, detail="Admin access required")
    except AppError as e:
        raise HTTPException(status_code=e.status_code, detail=str(e))
    except ValueError as e:
        msg = str(e)
        if msg == "Not authenticated":
            raise HTTPException(status_code=401, detail="Session expired")
        raise HTTPException(status_code=403, detail="Admin access required")


@router.get("/stats")
async def stats_endpoint(request: Request):
    """Return CRM system statistics (admin only)."""
    await _require_admin(request)
    return await admin_service.get_stats()


@router.get("/users")
async def get_users(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: str = Query(""),
):
    """Paginated user listing (admin only)."""
    await _require_admin(request)
    return await admin_service.get_paginated_users(search, page, limit)
