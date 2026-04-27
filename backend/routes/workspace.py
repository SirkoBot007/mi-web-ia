"""Workspace configuration: pipeline stages, lead sources, company settings."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from backend.dependencies import get_current_user_dep, require_admin
from backend.models.responses import UserResponse
import backend.database as db

router = APIRouter(prefix="/api/workspace", tags=["workspace"])

# ── Defaults ───────────────────────────────────────────────────────────────────
DEFAULTS: dict[str, Any] = {
    "pipeline_stages": [
        {"name": "Inquiry",     "color": "#6366f1"},
        {"name": "Viewing",     "color": "#f59e0b"},
        {"name": "Offer",       "color": "#3b82f6"},
        {"name": "Negotiation", "color": "#8b5cf6"},
        {"name": "Contract",    "color": "#10b981"},
        {"name": "Closed Won",  "color": "#22c55e"},
        {"name": "Closed Lost", "color": "#ef4444"},
    ],
    "lead_sources": ["Website", "Referral", "Social", "Cold Call", "CSV Import", "Public Form"],
    "property_types": ["Apartment", "Villa", "Office", "Retail", "Land", "Penthouse"],
}


async def _get(key: str) -> Any:
    col = db.get_workspace_config_collection()
    doc = await col.find_one({"key": key})
    return doc["value"] if doc and "value" in doc else DEFAULTS.get(key)


# ── Generic GET ────────────────────────────────────────────────────────────────
@router.get("/config/{key}")
async def get_config(key: str, current_user: UserResponse = Depends(get_current_user_dep)):
    value = await _get(key)
    return {"key": key, "value": value}


# ── Generic SET ────────────────────────────────────────────────────────────────
class ConfigBody(BaseModel):
    value: Any


@router.put("/config/{key}")
async def set_config(
    key: str, body: ConfigBody,
    current_user: UserResponse = Depends(require_admin),
):
    col = db.get_workspace_config_collection()
    await col.update_one(
        {"key": key},
        {"$set": {"key": key, "value": body.value}},
        upsert=True,
    )
    return {"message": "Saved", "key": key}
