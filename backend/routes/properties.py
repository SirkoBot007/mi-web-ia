"""Property management routes."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from backend.dal.helpers import clean_doc
from backend.dependencies import get_current_user_dep, require_manager
from backend.models.crm import PropertyCreate, PropertyUpdate
from backend.models.responses import UserResponse
import backend.database as db

router = APIRouter(prefix="/api/properties", tags=["properties"])


@router.get("")
async def list_properties(
    type: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    min_price: Optional[float] = Query(None),
    max_price: Optional[float] = Query(None),
    bedrooms: Optional[int] = Query(None),
    agent_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: UserResponse = Depends(get_current_user_dep),
):
    query: dict = {}
    if type:
        query["type"] = type
    if status:
        query["status"] = status
    if city:
        query["city"] = {"$regex": city, "$options": "i"}
    if min_price is not None:
        query.setdefault("price", {})["$gte"] = min_price
    if max_price is not None:
        query.setdefault("price", {})["$lte"] = max_price
    if bedrooms is not None:
        query["bedrooms"] = bedrooms
    if agent_id:
        query["agent_id"] = agent_id

    col = db.get_properties_collection()
    total = await col.count_documents(query)
    cursor = col.find(query).sort("created_at", -1).skip((page - 1) * limit).limit(limit)
    items = [clean_doc(doc) async for doc in cursor]
    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "pages": max(1, (total + limit - 1) // limit),
    }


@router.post("", status_code=201)
async def create_property(
    body: PropertyCreate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    now = datetime.now(timezone.utc)
    doc = {
        "property_id": str(uuid.uuid4()),
        **body.model_dump(),
        "created_at": now,
        "updated_at": now,
    }
    await db.get_properties_collection().insert_one(doc)
    return clean_doc(doc)


@router.get("/{property_id}")
async def get_property(
    property_id: str,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    doc = await db.get_properties_collection().find_one({"property_id": property_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Property not found")
    return clean_doc(doc)


@router.put("/{property_id}")
async def update_property(
    property_id: str,
    body: PropertyUpdate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.now(timezone.utc)
    result = await db.get_properties_collection().update_one(
        {"property_id": property_id}, {"$set": updates}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Property not found")
    doc = await db.get_properties_collection().find_one({"property_id": property_id})
    return clean_doc(doc)


@router.delete("/{property_id}")
async def delete_property(
    property_id: str,
    current_user: UserResponse = Depends(require_manager),
):
    result = await db.get_properties_collection().delete_one({"property_id": property_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Property not found")
    return {"message": "Property deleted"}


@router.get("/{property_id}/linked-leads")
async def linked_leads(
    property_id: str,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    """Return leads linked to this property via pipeline deals."""
    deals_col = db.get_deals_collection()
    leads_col = db.get_leads_collection()
    lead_ids: list[str] = []
    async for deal in deals_col.find({"property_id": property_id}, {"_id": 0, "lead_id": 1}):
        if deal.get("lead_id"):
            lead_ids.append(deal["lead_id"])
    leads = []
    unique_ids = list(set(lead_ids))
    if unique_ids:
        async for lead in leads_col.find({"lead_id": {"$in": unique_ids}}, {"_id": 0}):
            leads.append(lead)
    return {"leads": leads}
