"""Data-access layer for the feed_connectors collection."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

import backend.database as db


def _clean_feed(doc: dict) -> dict:
    d = dict(doc)
    d.pop("_id", None)
    for k, v in list(d.items()):
        if isinstance(v, datetime):
            d[k] = v.isoformat()
    return d


async def list_feeds() -> list[dict]:
    col = db.get_feed_connectors_collection()
    return [_clean_feed(f) async for f in col.find({}, {"_id": 0}).sort("created_at", -1)]


async def get_feed(feed_id: str) -> Optional[dict]:
    col = db.get_feed_connectors_collection()
    doc = await col.find_one({"feed_id": feed_id}, {"_id": 0})
    return _clean_feed(doc) if doc else None


async def create_feed(data: dict, user_id: str) -> dict:
    now = datetime.now(timezone.utc)
    feed = {
        "feed_id": str(uuid.uuid4()),
        **data,
        "webhook_secret": uuid.uuid4().hex,
        "last_sync": None,
        "last_sync_stats": None,
        "created_by": user_id,
        "created_at": now,
        "updated_at": now,
    }
    await db.get_feed_connectors_collection().insert_one(feed)
    return _clean_feed(feed)


async def update_feed(feed_id: str, updates: dict) -> Optional[dict]:
    updates["updated_at"] = datetime.now(timezone.utc)
    result = await db.get_feed_connectors_collection().update_one({"feed_id": feed_id}, {"$set": updates})
    if result.matched_count == 0:
        return None
    return await get_feed(feed_id)


async def delete_feed(feed_id: str) -> bool:
    result = await db.get_feed_connectors_collection().delete_one({"feed_id": feed_id})
    return result.deleted_count > 0


async def update_last_sync(feed_id: str, stats: dict, ts: datetime) -> None:
    await db.get_feed_connectors_collection().update_one(
        {"feed_id": feed_id},
        {"$set": {"last_sync": ts, "last_sync_stats": stats}},
    )


async def write_sync_log(entry: dict) -> None:
    await db.get_feed_sync_log_collection().insert_one(entry)


async def list_sync_log(feed_id: str, limit: int = 20) -> list[dict]:
    col = db.get_feed_sync_log_collection()
    return [_clean_feed(e) async for e in col.find({"feed_id": feed_id}, {"_id": 0}).sort("started_at", -1).limit(limit)]


async def list_recent_log(limit: int = 50) -> list[dict]:
    col = db.get_feed_sync_log_collection()
    return [_clean_feed(e) async for e in col.find({}, {"_id": 0}).sort("started_at", -1).limit(limit)]
