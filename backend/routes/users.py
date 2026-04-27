"""User management routes (admin only)."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from backend.auth import hash_password_async
from backend.dal import users as dal_users
from backend.dependencies import get_current_user_dep, require_admin, require_manager
from backend.models.crm import UserCreate, UserUpdate
from backend.models.responses import UserResponse

router = APIRouter(prefix="/api/users", tags=["users"])


def _clean_user(doc: dict) -> dict:
    doc.pop("_id", None)
    doc.pop("password_hash", None)
    return doc


@router.get("")
async def list_users_endpoint(
    role: Optional[str] = Query(None),
    current_user: UserResponse = Depends(require_manager),
):
    query: dict = {}
    if role:
        query["role"] = role
    users = await dal_users.list_users(query)
    return {"users": users, "total": len(users)}


@router.get("/agents")
async def list_agents_endpoint(
    current_user: UserResponse = Depends(get_current_user_dep),
):
    """Return all agents (for lead assignment dropdowns)."""
    agents = await dal_users.list_agents()
    return {"agents": agents}


@router.get("/team-stats")
async def team_stats_endpoint(current_user: UserResponse = Depends(require_manager)):
    """Return team statistics."""
    stats = await dal_users.get_team_stats(current_user.user_id)
    return stats


@router.post("", status_code=201)
async def create_user_endpoint(
    body: UserCreate,
    current_user: UserResponse = Depends(require_admin),
):
    existing = await dal_users.get_user_by_email(body.email)
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    hashed = await hash_password_async(body.password)
    user_id = await dal_users.create_user(
        email=body.email,
        name=body.name,
        password_hash=hashed,
        auth_type="email",
        role=body.role,
    )
    if body.phone:
        await dal_users.update_user(user_id, {"phone": body.phone})
    doc = await dal_users.get_user_by_id(user_id)
    return _clean_user(doc)


@router.get("/{user_id}")
async def get_user(
    user_id: str,
    current_user: UserResponse = Depends(require_manager),
):
    doc = await dal_users.get_user_by_id(user_id)
    if not doc:
        raise HTTPException(status_code=404, detail="User not found")
    return _clean_user(doc)


@router.put("/{user_id}")
async def update_user(
    user_id: str,
    body: UserUpdate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    # Non-admins can only update their own profile
    if user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    # Prevent self-demotion (applies to everyone including admins)
    if user_id == current_user.user_id and body.role is not None:
        raise HTTPException(status_code=400, detail="Cannot change your own role")
    # Only admin can change another user's role
    if body.role is not None and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required to change roles")
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.now(timezone.utc)
    if "role" in updates:
        updates["roles"] = [updates["role"]]
    success = await dal_users.update_user(user_id, updates)
    if not success:
        raise HTTPException(status_code=404, detail="User not found")
    doc = await dal_users.get_user_by_id(user_id)
    return _clean_user(doc)


@router.delete("/{user_id}")
async def delete_user(
    user_id: str,
    current_user: UserResponse = Depends(require_admin),
):
    if user_id == current_user.user_id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    success = await dal_users.delete_user(user_id)
    if not success:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User deleted"}
