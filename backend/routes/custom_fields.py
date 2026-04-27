"""Custom Fields — admin-defined dynamic fields for leads and properties."""
from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.dal.helpers import clean_doc
from backend.dependencies import get_current_user_dep, require_admin
from backend.models.responses import UserResponse
import backend.database as db

router = APIRouter(prefix="/api/custom-fields", tags=["custom_fields"])

VALID_TYPES = {"text", "number", "dropdown", "date", "checkbox", "longtext", "url", "email", "phone"}
VALID_ENTITIES = {"lead", "property"}


def _label_to_key(label: str) -> str:
    """'Investment Budget' → 'investment_budget'"""
    k = label.lower().strip()
    k = re.sub(r"[^a-z0-9_\s]", "", k)
    k = re.sub(r"\s+", "_", k.strip())
    return k or "field"


# ── List ───────────────────────────────────────────────────────────────────────
@router.get("")
async def list_fields(
    entity: Optional[str] = None,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    query: dict = {}
    if entity:
        query["entity_type"] = entity
    col = db.get_custom_fields_collection()
    fields = [clean_doc(f, serialize_dates=True) async for f in col.find(query, {"_id": 0}).sort("order", 1)]
    return {"fields": fields}


# ── Create ─────────────────────────────────────────────────────────────────────
class FieldBody(BaseModel):
    entity_type: str
    label: str
    type: str
    required: bool = False
    placeholder: str = ""
    options: List[str] = []


@router.post("")
async def create_field(body: FieldBody, current_user: UserResponse = Depends(require_admin)):
    if body.entity_type not in VALID_ENTITIES:
        raise HTTPException(status_code=400, detail="entity_type must be 'lead' or 'property'")
    if body.type not in VALID_TYPES:
        raise HTTPException(status_code=400, detail=f"type must be one of: {', '.join(sorted(VALID_TYPES))}")
    if not body.label.strip():
        raise HTTPException(status_code=400, detail="label is required")

    col = db.get_custom_fields_collection()
    # Atomic order counter via workspace_config to prevent race conditions
    from pymongo import ReturnDocument
    counter = await db.get_workspace_config_collection().find_one_and_update(
        {"key": f"cf_order_{body.entity_type}"},
        {"$inc": {"value": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    next_order = counter["value"] - 1

    field = {
        "field_id": str(uuid.uuid4()),
        "entity_type": body.entity_type,
        "label": body.label.strip(),
        "key": _label_to_key(body.label),
        "type": body.type,
        "required": body.required,
        "placeholder": body.placeholder.strip(),
        "options": [o.strip() for o in body.options if o.strip()],
        "order": next_order,
        "created_by": current_user.user_id,
        "created_at": datetime.now(timezone.utc),
    }
    await col.insert_one(field)
    return clean_doc(field)


# ── Update ─────────────────────────────────────────────────────────────────────
class UpdateFieldBody(BaseModel):
    label: Optional[str] = None
    required: Optional[bool] = None
    placeholder: Optional[str] = None
    options: Optional[List[str]] = None
    order: Optional[int] = None


@router.put("/{field_id}")
async def update_field(
    field_id: str, body: UpdateFieldBody,
    current_user: UserResponse = Depends(require_admin),
):
    updates: dict = {}
    if body.label is not None:
        updates["label"] = body.label.strip()
        updates["key"] = _label_to_key(body.label)
    if body.required is not None:
        updates["required"] = body.required
    if body.placeholder is not None:
        updates["placeholder"] = body.placeholder.strip()
    if body.options is not None:
        updates["options"] = [o.strip() for o in body.options if o.strip()]
    if body.order is not None:
        updates["order"] = body.order
    if not updates:
        raise HTTPException(status_code=400, detail="Nothing to update")

    col = db.get_custom_fields_collection()
    result = await col.update_one({"field_id": field_id}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Field not found")
    return {"message": "Updated"}


# ── Delete ─────────────────────────────────────────────────────────────────────
@router.delete("/{field_id}")
async def delete_field(
    field_id: str,
    current_user: UserResponse = Depends(require_admin),
):
    col = db.get_custom_fields_collection()
    result = await col.delete_one({"field_id": field_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Field not found")
    return {"message": "Deleted"}
