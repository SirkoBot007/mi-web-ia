"""Public lead capture form — no authentication required."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from backend.dependencies import require_admin
from backend.models.responses import UserResponse
import backend.database as db

router = APIRouter(prefix="/api/public", tags=["public"])


class PublicLeadRequest(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    interest: Optional[str] = None        # property type interest
    budget_min: Optional[float] = None
    budget_max: Optional[float] = None
    preferred_type: Optional[str] = None
    preferred_location: Optional[str] = None
    preferred_bedrooms: Optional[int] = None
    timeline: Optional[str] = None        # e.g. "1-3 months", "6-12 months"
    notes: Optional[str] = None


async def _round_robin_agent() -> Optional[str]:
    """Return next agent via round-robin if workspace auto-assign is enabled."""
    cfg_col = db.get_workspace_config_collection()
    ws = await cfg_col.find_one({"key": "workspace_settings"})
    if not ws or not ws.get("auto_assign"):
        return None
    users_col = db.get_users_collection()
    agents = [doc async for doc in users_col.find(
        {"role": {"$in": ["agent", "manager"]}, "is_active": {"$ne": False}},
        {"_id": 0, "user_id": 1},
    )]
    if not agents:
        return None
    # Atomic round-robin index increment
    from pymongo import ReturnDocument
    result = await cfg_col.find_one_and_update(
        {"key": "rr_index"},
        {"$inc": {"index": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    idx = (result["index"] - 1) % len(agents)
    return agents[idx]["user_id"]


class WorkspaceSettingsBody(BaseModel):
    auto_assign: bool = False


@router.put("/workspace-settings")
async def save_workspace_settings(body: WorkspaceSettingsBody, _: UserResponse = Depends(require_admin)):
    """Persist workspace settings (auto_assign) to DB for round-robin use."""
    col = db.get_workspace_config_collection()
    await col.update_one(
        {"key": "workspace_settings"},
        {"$set": {"key": "workspace_settings", "auto_assign": body.auto_assign}},
        upsert=True,
    )
    return {"message": "Workspace settings saved"}


@router.post("/lead-capture", status_code=201)
async def capture_lead(body: PublicLeadRequest):
    now = datetime.now(timezone.utc)
    assigned_to = await _round_robin_agent()
    doc = {
        "lead_id": str(uuid.uuid4()),
        **body.model_dump(),
        "source": "public_form",
        "status": "new",
        "assigned_to": assigned_to,
        "ai_score": None,
        "ai_grade": None,
        "created_at": now,
        "updated_at": now,
    }
    await db.get_leads_collection().insert_one(doc)
    return {"message": "Thank you! We will contact you shortly.", "lead_id": doc["lead_id"]}


@router.get("/config")
async def get_form_config():
    return {
        "property_types": ["house", "apartment", "condo", "commercial", "land"],
        "title": "Find Your Dream Property",
        "subtitle": "Fill in your details and we'll match you with the perfect property.",
        "timelines": ["ASAP", "1-3 months", "3-6 months", "6-12 months", "Just browsing"],
    }
