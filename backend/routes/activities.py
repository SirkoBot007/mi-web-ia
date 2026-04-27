"""Client communication log (activities) routes."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from backend.dal.helpers import clean_doc
from backend.dependencies import get_current_user_dep
from backend.models.crm import ActivityCreate
from backend.models.responses import UserResponse
import backend.database as db

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.get("")
async def list_activities(
    lead_id: Optional[str] = Query(None),
    type: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    current_user: UserResponse = Depends(get_current_user_dep),
):
    query: dict = {}
    if lead_id:
        query["lead_id"] = lead_id
    if type:
        query["type"] = type

    col = db.get_activities_collection()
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
async def create_activity(
    body: ActivityCreate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    doc = {
        "activity_id": str(uuid.uuid4()),
        **body.model_dump(),
        "created_by": current_user.user_id,
        "created_at": datetime.now(timezone.utc),
    }
    await db.get_activities_collection().insert_one(doc)
    return clean_doc(doc)


@router.delete("/{activity_id}")
async def delete_activity(
    activity_id: str,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    doc = await db.get_activities_collection().find_one({"activity_id": activity_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Activity not found")
    if current_user.role == "agent" and doc.get("created_by") != current_user.user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    await db.get_activities_collection().delete_one({"activity_id": activity_id})
    return {"message": "Activity deleted"}
