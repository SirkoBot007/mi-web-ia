"""AI routes — lead scoring, property matching, description generation, model config."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.dependencies import get_current_user_dep, require_admin
from backend.models.responses import UserResponse
from backend.services import ai_service
import backend.database as db

router = APIRouter(prefix="/api/ai", tags=["ai"])

_CONFIG_KEY = "ai_model"


async def _get_model_config() -> tuple[str, str]:
    """Return (provider, model) from DB config or defaults."""
    col = db.get_workspace_config_collection()
    doc = await col.find_one({"key": _CONFIG_KEY})
    if doc:
        return doc.get("provider", ai_service.DEFAULT_PROVIDER), doc.get("model", ai_service.DEFAULT_MODEL)
    return ai_service.DEFAULT_PROVIDER, ai_service.DEFAULT_MODEL


# ── Config ─────────────────────────────────────────────────────────────────────
@router.get("/config")
async def get_ai_config(current_user: UserResponse = Depends(get_current_user_dep)):
    """Return current AI model config and available models."""
    provider, model = await _get_model_config()
    return {
        "provider": provider,
        "model": model,
        "available_models": ai_service.AVAILABLE_MODELS,
    }


class AiConfigBody(BaseModel):
    model_id: str  # one of the ids in AVAILABLE_MODELS


@router.post("/config")
async def set_ai_config(body: AiConfigBody, current_user: UserResponse = Depends(require_admin)):
    """Save AI model selection (admin only)."""
    selected = next((m for m in ai_service.AVAILABLE_MODELS if m["id"] == body.model_id), None)
    if not selected:
        raise HTTPException(status_code=400, detail=f"Unknown model id: {body.model_id}")
    col = db.get_workspace_config_collection()
    await col.update_one(
        {"key": _CONFIG_KEY},
        {"$set": {"key": _CONFIG_KEY, "provider": selected["provider"], "model": selected["model"], "model_id": selected["id"]}},
        upsert=True,
    )
    return {"message": "AI model updated", "model_id": selected["id"], "label": selected["label"]}


# ── Lead scoring ───────────────────────────────────────────────────────────────
@router.post("/score/{lead_id}")
async def score_lead(lead_id: str, current_user: UserResponse = Depends(get_current_user_dep)):
    doc = await db.get_leads_collection().find_one({"lead_id": lead_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Lead not found")
    doc.pop("_id", None)
    provider, model = await _get_model_config()
    result = await ai_service.score_lead(doc, provider=provider, model=model)
    await db.get_leads_collection().update_one(
        {"lead_id": lead_id},
        {"$set": {"ai_score": result["score"], "ai_grade": result["grade"]}},
    )
    return result


# ── Property matching ──────────────────────────────────────────────────────────
@router.post("/match/{lead_id}")
async def match_properties(lead_id: str, current_user: UserResponse = Depends(get_current_user_dep)):
    lead = await db.get_leads_collection().find_one({"lead_id": lead_id})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    lead.pop("_id", None)
    cursor = db.get_properties_collection().find({"status": "available"}).limit(30)
    properties = [{k: v for k, v in doc.items() if k != "_id"} async for doc in cursor]
    provider, model = await _get_model_config()
    matches = await ai_service.match_properties(lead, properties, provider=provider, model=model)
    return {"lead_id": lead_id, "matches": matches}


# ── Property description ───────────────────────────────────────────────────────
@router.post("/property-description/{property_id}")
async def generate_description(property_id: str, current_user: UserResponse = Depends(get_current_user_dep)):
    prop = await db.get_properties_collection().find_one({"property_id": property_id})
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    prop.pop("_id", None)
    provider, model = await _get_model_config()
    description = await ai_service.generate_property_description(prop, provider=provider, model=model)
    return {"description": description}
