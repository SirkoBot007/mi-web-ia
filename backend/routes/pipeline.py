"""Deal pipeline (Kanban) routes."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.errors import DuplicateKeyError

from backend.dal.helpers import clean_doc
from backend.dependencies import get_current_user_dep
from backend.models.crm import DealCreate, DealStageUpdate, DealUpdate
from backend.models.responses import UserResponse
import backend.database as db

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])

STAGES = ["inquiry", "viewing", "offer", "negotiation", "contract", "closed_won", "closed_lost"]


def _deal_filter(deal_id: str, user: UserResponse) -> dict:
    """Enforce ownership for agents."""
    q = {"deal_id": deal_id}
    if user.role == "agent":
        q["agent_id"] = user.user_id
    return q


@router.get("")
async def list_deals(
    stage: Optional[str] = Query(None),
    agent_id: Optional[str] = Query(None),
    lead_id: Optional[str] = Query(None),
    current_user: UserResponse = Depends(get_current_user_dep),
):
    query: dict = {}
    if stage:
        query["stage"] = stage
    if lead_id:
        query["lead_id"] = lead_id
    if agent_id:
        query["agent_id"] = agent_id
    elif current_user.role == "agent":
        query["agent_id"] = current_user.user_id

    col = db.get_deals_collection()
    cursor = col.find(query).sort("created_at", -1)
    items = [clean_doc(doc) async for doc in cursor]
    # Group by stage dynamically — supports custom workspace stages
    grouped: dict = {}
    for item in items:
        stage_key = item.get("stage", "inquiry")
        if stage_key not in grouped:
            grouped[stage_key] = []
        grouped[stage_key].append(item)
    return {"deals": items, "grouped": grouped, "stages": STAGES}


@router.post("", status_code=201)
async def create_deal(
    body: DealCreate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    now = datetime.now(timezone.utc)
    agent_id = body.agent_id or current_user.user_id
    doc = {
        "deal_id": str(uuid.uuid4()),
        **body.model_dump(),
        "agent_id": agent_id,
        "created_at": now,
        "updated_at": now,
    }
    try:
        await db.get_deals_collection().insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="A deal with this lead and property already exists")
    return clean_doc(doc)


@router.get("/{deal_id}")
async def get_deal(
    deal_id: str,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    doc = await db.get_deals_collection().find_one(_deal_filter(deal_id, current_user))
    if not doc:
        raise HTTPException(status_code=404, detail="Deal not found")
    return clean_doc(doc)


@router.put("/{deal_id}")
async def update_deal(
    deal_id: str,
    body: DealUpdate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.now(timezone.utc)
    result = await db.get_deals_collection().update_one(
        _deal_filter(deal_id, current_user), {"$set": updates}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Deal not found")
    doc = await db.get_deals_collection().find_one({"deal_id": deal_id})
    return clean_doc(doc)


@router.put("/{deal_id}/stage")
async def update_deal_stage(
    deal_id: str,
    body: DealStageUpdate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    result = await db.get_deals_collection().update_one(
        _deal_filter(deal_id, current_user),
        {"$set": {"stage": body.stage, "updated_at": datetime.now(timezone.utc)}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Deal not found")
    doc = await db.get_deals_collection().find_one({"deal_id": deal_id})
    return clean_doc(doc)


@router.delete("/{deal_id}")
async def delete_deal(
    deal_id: str,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    result = await db.get_deals_collection().delete_one(_deal_filter(deal_id, current_user))
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Deal not found")
    return {"message": "Deal deleted"}
