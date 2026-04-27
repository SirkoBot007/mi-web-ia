"""Data access layer for user documents in MongoDB."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

import backend.database as db
from backend.core.search import build_search_terms


async def get_user_by_email(email: str) -> Optional[dict]:
    """Look up a user by email. Returns the raw MongoDB doc or None."""
    return await db.get_users_collection().find_one({"email": email})


async def get_user_by_id(user_id: str) -> Optional[dict]:
    """Look up a user by UUID. Returns the raw MongoDB doc or None."""
    return await db.get_users_collection().find_one({"user_id": user_id})


async def update_user_role(user_id: str, role: str) -> bool:
    """Update a user's role. Also adds to roles array. Returns True if updated."""
    result = await db.get_users_collection().update_one(
        {"user_id": user_id}, {"$set": {"role": role}}
    )
    # Also ensure the role is in the roles array
    user = await get_user_by_id(user_id)
    if user:
        roles = user.get("roles", ["user"])
        if role not in roles:
            roles.append(role)
            await db.get_users_collection().update_one(
                {"user_id": user_id}, {"$set": {"roles": roles}}
            )
    return result.modified_count > 0


async def update_user_roles(user_id: str, roles: list) -> bool:
    """Set a user's roles array. Returns True if updated."""
    # Keep backward compat: set role to first role or "user"
    primary_role = roles[0] if roles else "user"
    result = await db.get_users_collection().update_one(
        {"user_id": user_id}, {"$set": {"roles": roles, "role": primary_role}}
    )
    return result.modified_count > 0



async def list_users(query: dict = None) -> list[dict]:
    """List all users matching the query."""
    col = db.get_users_collection()
    cursor = col.find(query or {}, {"_id": 0, "password_hash": 0})
    return await cursor.to_list(length=500)


async def list_agents() -> list[dict]:
    """List users with 'agent' role."""
    col = db.get_users_collection()
    cursor = col.find({"role": "agent"}, {"_id": 0, "password_hash": 0})
    return await cursor.to_list(length=500)


async def get_team_stats(user_id: str) -> dict:
    """Get team statistics for a manager or admin."""
    users_col = db.get_users_collection()
    leads_col = db.get_leads_collection()
    
    # Count team members and total leads
    team_count = await users_col.count_documents({"role": "agent"})
    total_leads = await leads_col.count_documents({})
    
    # Get per-agent lead counts
    pipeline = [
        {"$group": {"_id": "$assigned_to", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
    ]
    agent_stats_cursor = leads_col.aggregate(pipeline)
    agent_stats = await agent_stats_cursor.to_list(length=100)
    
    # Match agent IDs to names
    agent_map = {}
    async for u in users_col.find({"role": "agent"}, {"_id": 0, "user_id": 1, "name": 1}):
        agent_map[u["user_id"]] = u["name"]
    
    breakdown = []
    for stat in agent_stats:
        agent_id = stat["_id"]
        if agent_id and agent_id in agent_map:
            breakdown.append({"agent": agent_map[agent_id], "leads": stat["count"]})
    
    return {"team_count": team_count, "total_leads": total_leads, "breakdown": breakdown}


async def update_user(user_id: str, updates: dict) -> bool:
    """Update a user. Returns True if modified."""
    col = db.get_users_collection()
    result = await col.update_one({"user_id": user_id}, {"$set": updates})
    return result.modified_count > 0


async def delete_user(user_id: str) -> bool:
    """Delete a user. Returns True if deleted."""
    col = db.get_users_collection()
    result = await col.delete_one({"user_id": user_id})
    return result.deleted_count > 0


async def update_password(user_id: str, password_hash: str) -> bool:
    """Update a user's password hash. Returns True if a user was updated."""
    result = await db.get_users_collection().update_one(
        {"user_id": user_id}, {"$set": {"password_hash": password_hash}}
    )
    return result.modified_count > 0


async def create_user(
    email: str,
    name: str,
    password_hash: Optional[str],
    auth_type: str,
    picture: Optional[str] = None,
    role: str = "user",
) -> str:
    """Insert a new user document. Returns the generated UUID user_id."""
    user_id = str(uuid.uuid4())
    roles = [role]
    doc = {
        "user_id": user_id,
        "email": email,
        "name": name,
        "password_hash": password_hash,
        "picture": picture,
        "auth_type": auth_type,
        "role": role,
        "roles": roles,
        "created_at": datetime.now(timezone.utc),
    }
    doc["search_terms"] = build_search_terms(email, name)
    await db.get_users_collection().insert_one(doc)
    return user_id
