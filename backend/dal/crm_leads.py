"""Data-access layer for the leads collection."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

import backend.database as db
from backend.dal.helpers import clean_doc


async def count_leads(query: dict) -> int:
    return await db.get_leads_collection().count_documents(query)


async def list_leads(
    query: dict,
    page: int = 1,
    limit: int = 20,
) -> tuple[list[dict], int]:
    col = db.get_leads_collection()
    total = await col.count_documents(query)
    cursor = col.find(query).sort("created_at", -1).skip((page - 1) * limit).limit(limit)
    items = [clean_doc(doc) async for doc in cursor]
    return items, total


async def get_lead_by_id(lead_id: str) -> Optional[dict]:
    doc = await db.get_leads_collection().find_one({"lead_id": lead_id})
    return clean_doc(doc) if doc else None


async def create_lead(data: dict) -> dict:
    now = datetime.now(timezone.utc)
    doc = {
        "lead_id": str(uuid.uuid4()),
        **data,
        "ai_score": None,
        "created_at": now,
        "updated_at": now,
    }
    await db.get_leads_collection().insert_one(doc)
    return clean_doc(doc)


async def update_lead(lead_id: str, updates: dict) -> Optional[dict]:
    updates["updated_at"] = datetime.now(timezone.utc)
    await db.get_leads_collection().update_one({"lead_id": lead_id}, {"$set": updates})
    return await get_lead_by_id(lead_id)


async def delete_lead(lead_id: str) -> bool:
    result = await db.get_leads_collection().delete_one({"lead_id": lead_id})
    return result.deleted_count > 0


async def assign_lead(lead_id: str, agent_id: str) -> bool:
    result = await db.get_leads_collection().update_one(
        {"lead_id": lead_id},
        {"$set": {"assigned_to": agent_id, "updated_at": datetime.now(timezone.utc)}},
    )
    return result.matched_count > 0


async def bulk_assign(lead_ids: list[str], agent_id: str) -> int:
    result = await db.get_leads_collection().update_many(
        {"lead_id": {"$in": lead_ids}},
        {"$set": {"assigned_to": agent_id, "updated_at": datetime.now(timezone.utc)}},
    )
    return result.modified_count


async def insert_many_leads(docs: list[dict]) -> int:
    result = await db.get_leads_collection().insert_many(docs, ordered=False)
    return len(result.inserted_ids)
