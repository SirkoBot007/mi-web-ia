"""Feed sync engine: field mapping, transformation, and upsert logic."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from pymongo import ReturnDocument

import backend.database as db
from backend.dal import feeds as dal_feeds

# ── Standard property CRM fields ───────────────────────────────────────────────
STANDARD_FIELDS = {
    "external_id", "title", "type", "status", "price", "address",
    "city", "bedrooms", "bathrooms", "area_sqft", "description", "images",
}


def _get_nested(record: Any, path: str) -> Any:
    """Extract value using dot-notation path: 'location.city'."""
    parts = path.split(".")
    cur = record
    for part in parts:
        if isinstance(cur, dict):
            cur = cur.get(part)
        elif isinstance(cur, list):
            try:
                cur = cur[int(part)]
            except (ValueError, IndexError):
                return None
        else:
            return None
    return cur


def _apply_transform(value: Any, transform: str, config: dict) -> Any:
    if transform == "direct":
        return value
    if transform == "value_map":
        m = config.get("map", {})
        return m.get(str(value), value) if value is not None else None
    if transform == "unit_convert":
        unit_type = config.get("unit_type", "")
        try:
            v = float(value)
            if unit_type == "sqm_to_sqft":
                return round(v * 10.764, 2)
            if unit_type == "cents_to_dollars":
                return round(v / 100, 2)
            if unit_type == "feet_to_sqm":
                return round(v / 10.764, 2)
        except (TypeError, ValueError):
            pass
        return value
    if transform == "array_extract":
        return value
    if transform == "default":
        return value if (value is not None and value != "") else config.get("default_value")
    return value


def map_record(record: dict, mappings: list) -> tuple[dict, Optional[str]]:
    """Apply field mappings to one record. Returns (property_data, external_id)."""
    prop: dict = {}
    custom: dict = {}
    external_id: Optional[str] = None

    for m in mappings:
        src = m.get("source_field", "")
        crm = m.get("crm_field", "")
        if not src or not crm:
            continue
        raw = _get_nested(record, src)
        val = _apply_transform(raw, m.get("transform", "direct"), m.get("transform_config") or {})
        if crm == "external_id":
            external_id = str(val) if val is not None else None
        elif crm in STANDARD_FIELDS:
            if val is not None:
                prop[crm] = val
        else:
            if val is not None:
                custom[crm] = val

    if custom:
        prop["custom_fields"] = custom
    return prop, external_id


def extract_records(payload: Any, pull_path: Optional[str] = None) -> list:
    """Pull a record array from a JSON payload, optionally using a dot-path hint."""
    if pull_path:
        val = _get_nested(payload, pull_path)
        if isinstance(val, list):
            return val
        return [val] if val else []
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        for key in ("listings", "properties", "data", "items", "results"):
            if isinstance(payload.get(key), list):
                return payload[key]
        return [payload]
    return []


async def _auto_match_leads(property_id: str, price: float, now: datetime) -> int:
    matched = 0
    leads_col = db.get_leads_collection()
    deals_col = db.get_deals_collection()
    cursor = leads_col.find({
        "budget_min": {"$lte": price},
        "budget_max": {"$gte": price},
        "status": {"$in": ["new", "contacted", "qualified"]},
    })
    async for lead in cursor:
        existing = await deals_col.find_one({"lead_id": lead["lead_id"], "property_id": property_id})
        if not existing:
            await deals_col.insert_one({
                "deal_id": str(uuid.uuid4()),
                "lead_id": lead["lead_id"],
                "property_id": property_id,
                "title": f"Auto-match: {lead.get('name', 'Lead')}",
                "stage": "inquiry",
                "agent_id": lead.get("assigned_to"),
                "value": price,
                "notes": "Auto-matched by Feed Connector",
                "created_at": now,
                "updated_at": now,
            })
            matched += 1
    return matched


async def sync_records(feed_id: str, feed_name: str, records: list, mappings: list, method: str) -> dict:
    """Core upsert engine: map → deduplicate → persist → auto-match."""
    props_col = db.get_properties_collection()
    stats = {"received": len(records), "created": 0, "updated": 0, "skipped": 0, "errors": 0, "matched": 0}
    errors: list[str] = []
    now = datetime.now(timezone.utc)

    for record in records:
        try:
            prop_data, external_id = map_record(record, mappings)

            if not prop_data.get("title") and not prop_data.get("address"):
                stats["skipped"] += 1
                continue

            if not prop_data.get("title"):
                parts = [prop_data.get("type", "Property")]
                if prop_data.get("city"):
                    parts.append(f"in {prop_data['city']}")
                prop_data["title"] = " ".join(parts)

            prop_data.setdefault("status", "available")
            prop_data.setdefault("type", "house")
            prop_data.setdefault("address", "")
            prop_data.setdefault("city", "")

            if external_id:
                create_fields = {
                    "property_id": str(uuid.uuid4()),
                    "external_id": external_id,
                    "external_source": feed_id,
                    "images": [],
                    "created_at": now,
                }
                result = await props_col.find_one_and_update(
                    {"external_id": external_id, "external_source": feed_id},
                    {"$set": {**prop_data, "updated_at": now}, "$setOnInsert": create_fields},
                    upsert=True,
                    return_document=ReturnDocument.AFTER,
                    projection={"_id": 0, "created_at": 1, "property_id": 1, "price": 1},
                )
                was_created = result.get("created_at") == now
                if was_created:
                    stats["created"] += 1
                    price = prop_data.get("price")
                    if price and float(price) > 0:
                        stats["matched"] += await _auto_match_leads(result["property_id"], float(price), now)
                else:
                    stats["updated"] += 1
            else:
                doc = {
                    "property_id": str(uuid.uuid4()),
                    "images": [],
                    "created_at": now,
                    "updated_at": now,
                    **prop_data,
                }
                await props_col.insert_one(doc)
                stats["created"] += 1

        except Exception as exc:
            stats["errors"] += 1
            errors.append(str(exc)[:300])

    # Write sync log
    await dal_feeds.write_sync_log({
        "log_id": str(uuid.uuid4()),
        "feed_id": feed_id,
        "feed_name": feed_name,
        "method": method,
        "started_at": now,
        "finished_at": datetime.now(timezone.utc),
        "stats": stats,
        "errors": errors[:20],
    })
    await dal_feeds.update_last_sync(feed_id, stats, now)
    return stats
