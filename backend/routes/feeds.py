"""Phase 8 — Listing Feed Connector: webhook, upload, API pull, sync engine, auto-match."""
from __future__ import annotations

import csv
import hashlib
import hmac as _hmac
import io
import json
from typing import Any, Dict, List, Optional

import httpx
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from pydantic import BaseModel

from backend.dal import feeds as dal_feeds
from backend.dependencies import get_current_user_dep, require_admin
from backend.models.responses import UserResponse
from backend.services.feeds_service import (
    extract_records,
    map_record,
    sync_records,
)

# Re-export PRESETS here so FeedConnector.tsx preset lookup still works
PRESETS: Dict[str, Dict] = {
    "reso": {
        "name": "RESO Standard (US)",
        "mappings": [
            {"source_field": "ListingId", "crm_field": "external_id", "transform": "direct", "transform_config": {}},
            {"source_field": "ListPrice", "crm_field": "price", "transform": "direct", "transform_config": {}},
            {"source_field": "UnparsedAddress", "crm_field": "title", "transform": "direct", "transform_config": {}},
            {"source_field": "PropertyType", "crm_field": "type", "transform": "value_map", "transform_config": {"map": {"Residential": "house", "Condominium": "apartment", "Commercial": "commercial", "Land": "land"}}},
            {"source_field": "StreetAddress", "crm_field": "address", "transform": "direct", "transform_config": {}},
            {"source_field": "City", "crm_field": "city", "transform": "direct", "transform_config": {}},
            {"source_field": "BedroomsTotal", "crm_field": "bedrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "BathroomsTotal", "crm_field": "bathrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "LivingArea", "crm_field": "area_sqft", "transform": "direct", "transform_config": {}},
            {"source_field": "PublicRemarks", "crm_field": "description", "transform": "direct", "transform_config": {}},
            {"source_field": "StandardStatus", "crm_field": "status", "transform": "value_map", "transform_config": {"map": {"Active": "available", "Pending": "under_offer", "Closed": "sold"}}},
        ],
    },
    "rightmove": {
        "name": "Rightmove (UK)",
        "mappings": [
            {"source_field": "agent_ref", "crm_field": "external_id", "transform": "direct", "transform_config": {}},
            {"source_field": "price", "crm_field": "price", "transform": "direct", "transform_config": {}},
            {"source_field": "display_address", "crm_field": "title", "transform": "direct", "transform_config": {}},
            {"source_field": "property_type", "crm_field": "type", "transform": "value_map", "transform_config": {"map": {"Detached": "house", "Semi-Detached": "house", "Flat": "apartment", "Land": "land", "Commercial": "commercial"}}},
            {"source_field": "displayable_address", "crm_field": "address", "transform": "direct", "transform_config": {}},
            {"source_field": "town", "crm_field": "city", "transform": "direct", "transform_config": {}},
            {"source_field": "bedrooms", "crm_field": "bedrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "bathrooms", "crm_field": "bathrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "summary", "crm_field": "description", "transform": "direct", "transform_config": {}},
        ],
    },
    "bayut": {
        "name": "Bayut (UAE)",
        "mappings": [
            {"source_field": "id", "crm_field": "external_id", "transform": "direct", "transform_config": {}},
            {"source_field": "price", "crm_field": "price", "transform": "direct", "transform_config": {}},
            {"source_field": "title", "crm_field": "title", "transform": "direct", "transform_config": {}},
            {"source_field": "type", "crm_field": "type", "transform": "value_map", "transform_config": {"map": {"apartment": "apartment", "villa": "house", "office": "commercial", "land": "land", "penthouse": "apartment"}}},
            {"source_field": "location.city", "crm_field": "city", "transform": "array_extract", "transform_config": {}},
            {"source_field": "rooms", "crm_field": "bedrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "baths", "crm_field": "bathrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "area", "crm_field": "area_sqft", "transform": "unit_convert", "transform_config": {"unit_type": "sqm_to_sqft"}},
            {"source_field": "description", "crm_field": "description", "transform": "direct", "transform_config": {}},
        ],
    },
    "propertyguru": {
        "name": "PropertyGuru (SEA)",
        "mappings": [
            {"source_field": "listing_id", "crm_field": "external_id", "transform": "direct", "transform_config": {}},
            {"source_field": "asking_price_cents", "crm_field": "price", "transform": "unit_convert", "transform_config": {"unit_type": "cents_to_dollars"}},
            {"source_field": "title", "crm_field": "title", "transform": "direct", "transform_config": {}},
            {"source_field": "property_type", "crm_field": "type", "transform": "value_map", "transform_config": {"map": {"Condominium": "apartment", "Terrace": "house", "Bungalow": "house", "Land": "land", "Office": "commercial"}}},
            {"source_field": "address", "crm_field": "address", "transform": "direct", "transform_config": {}},
            {"source_field": "district", "crm_field": "city", "transform": "direct", "transform_config": {}},
            {"source_field": "bedroom", "crm_field": "bedrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "bathroom", "crm_field": "bathrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "floor_area", "crm_field": "area_sqft", "transform": "direct", "transform_config": {}},
            {"source_field": "formatted_description", "crm_field": "description", "transform": "direct", "transform_config": {}},
        ],
    },
    "generic": {
        "name": "Generic JSON",
        "mappings": [
            {"source_field": "id", "crm_field": "external_id", "transform": "direct", "transform_config": {}},
            {"source_field": "title", "crm_field": "title", "transform": "direct", "transform_config": {}},
            {"source_field": "price", "crm_field": "price", "transform": "direct", "transform_config": {}},
            {"source_field": "type", "crm_field": "type", "transform": "direct", "transform_config": {}},
            {"source_field": "address", "crm_field": "address", "transform": "direct", "transform_config": {}},
            {"source_field": "city", "crm_field": "city", "transform": "direct", "transform_config": {}},
            {"source_field": "bedrooms", "crm_field": "bedrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "bathrooms", "crm_field": "bathrooms", "transform": "direct", "transform_config": {}},
            {"source_field": "area_sqft", "crm_field": "area_sqft", "transform": "direct", "transform_config": {}},
            {"source_field": "description", "crm_field": "description", "transform": "direct", "transform_config": {}},
        ],
    },
}

router = APIRouter(prefix="/api/feeds", tags=["feeds"])


# ── Preset endpoints ───────────────────────────────────────────────────────────
@router.get("/presets")
async def list_presets(_: UserResponse = Depends(get_current_user_dep)):
    return {"presets": [{"id": k, "name": v["name"], "mapping_count": len(v["mappings"])} for k, v in PRESETS.items()]}


@router.get("/presets/{preset_id}")
async def get_preset(preset_id: str, _: UserResponse = Depends(get_current_user_dep)):
    if preset_id not in PRESETS:
        raise HTTPException(404, "Preset not found")
    return PRESETS[preset_id]


# ── Recent log (static path — must come before /{feed_id} routes) ─────────────
@router.get("/log/recent")
async def recent_log(limit: int = Query(50, le=200), _: UserResponse = Depends(get_current_user_dep)):
    entries = await dal_feeds.list_recent_log(limit)
    return {"entries": entries}


# ── Webhook (PUBLIC — no JWT, secret-validated) ────────────────────────────────
@router.post("/webhook/{feed_id}")
async def receive_webhook(
    feed_id: str,
    request: Request,
    secret: Optional[str] = Query(None),
):
    feed = await dal_feeds.get_feed(feed_id)
    if not feed:
        raise HTTPException(404, "Feed not found")
    if not feed.get("enabled"):
        raise HTTPException(403, "Feed is disabled")

    raw_body = await request.body()

    if secret:
        if secret != feed["webhook_secret"]:
            raise HTTPException(403, "Invalid secret")
    else:
        sig = request.headers.get("x-feed-signature", "")
        if sig.startswith("sha256="):
            computed = _hmac.new(feed["webhook_secret"].encode(), raw_body, hashlib.sha256).hexdigest()
            if not _hmac.compare_digest(sig[7:], computed):
                raise HTTPException(403, "Invalid HMAC signature")
        else:
            raise HTTPException(403, "Provide ?secret= query param or X-Feed-Signature header")

    try:
        payload = json.loads(raw_body)
    except Exception:
        raise HTTPException(400, "Invalid JSON")

    records = extract_records(payload)
    stats = await sync_records(feed_id, feed["name"], records, feed["field_mappings"], "webhook")
    return {"message": "Sync complete", "stats": stats}


# ── Feed CRUD ──────────────────────────────────────────────────────────────────
@router.get("")
async def list_feeds(_: UserResponse = Depends(get_current_user_dep)):
    feeds = await dal_feeds.list_feeds()
    return {"feeds": feeds}


class FeedBody(BaseModel):
    name: str
    ingestion_method: str
    preset: str = "generic"
    field_mappings: List[Dict[str, Any]] = []
    api_pull_url: Optional[str] = None
    api_pull_headers: Optional[Dict[str, str]] = None
    api_pull_path: Optional[str] = None
    enabled: bool = True


@router.post("", status_code=201)
async def create_feed(body: FeedBody, current_user: UserResponse = Depends(require_admin)):
    mappings = body.field_mappings or PRESETS.get(body.preset, PRESETS["generic"])["mappings"]
    data = {
        "name": body.name,
        "ingestion_method": body.ingestion_method,
        "preset": body.preset,
        "field_mappings": mappings,
        "api_pull_url": body.api_pull_url,
        "api_pull_headers": body.api_pull_headers or {},
        "api_pull_path": body.api_pull_path,
        "enabled": body.enabled,
    }
    return await dal_feeds.create_feed(data, current_user.user_id)


class FeedUpdate(BaseModel):
    name: Optional[str] = None
    ingestion_method: Optional[str] = None
    field_mappings: Optional[List[Dict[str, Any]]] = None
    api_pull_url: Optional[str] = None
    api_pull_headers: Optional[Dict[str, str]] = None
    api_pull_path: Optional[str] = None
    enabled: Optional[bool] = None


@router.put("/{feed_id}")
async def update_feed(feed_id: str, body: FeedUpdate, _: UserResponse = Depends(require_admin)):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    result = await dal_feeds.update_feed(feed_id, updates)
    if result is None:
        raise HTTPException(404, "Feed not found")
    return result


@router.delete("/{feed_id}")
async def delete_feed(feed_id: str, _: UserResponse = Depends(require_admin)):
    deleted = await dal_feeds.delete_feed(feed_id)
    if not deleted:
        raise HTTPException(404, "Feed not found")
    return {"message": "Deleted"}


# ── Manual upload (JSON or CSV) ────────────────────────────────────────────────
@router.post("/{feed_id}/upload")
async def upload_file(
    feed_id: str,
    file: UploadFile = File(...),
    _: UserResponse = Depends(get_current_user_dep),
):
    feed = await dal_feeds.get_feed(feed_id)
    if not feed:
        raise HTTPException(404, "Feed not found")

    content = await file.read()
    fname = (file.filename or "").lower()
    records: list = []

    if fname.endswith(".csv"):
        text = content.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        records = [dict(row) for row in reader]
    else:
        payload = json.loads(content)
        records = extract_records(payload)

    stats = await sync_records(feed_id, feed["name"], records, feed["field_mappings"], "upload")
    return {"message": "Upload complete", "stats": stats}


# ── API Pull ───────────────────────────────────────────────────────────────────
@router.post("/{feed_id}/pull")
async def api_pull(feed_id: str, _: UserResponse = Depends(get_current_user_dep)):
    feed = await dal_feeds.get_feed(feed_id)
    if not feed:
        raise HTTPException(404, "Feed not found")
    if not feed.get("api_pull_url"):
        raise HTTPException(400, "No API pull URL configured")

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(feed["api_pull_url"], headers=feed.get("api_pull_headers") or {})
            resp.raise_for_status()
            payload = resp.json()
    except httpx.HTTPError as exc:
        raise HTTPException(502, f"Failed to fetch API: {exc}")

    records = extract_records(payload, feed.get("api_pull_path"))
    stats = await sync_records(feed_id, feed["name"], records, feed["field_mappings"], "api_pull")
    return {"message": "API pull complete", "stats": stats}


# ── Test mapping (preview without persisting) ──────────────────────────────────
class TestBody(BaseModel):
    sample: Any
    mappings: Optional[List[Dict[str, Any]]] = None


@router.post("/{feed_id}/test")
async def test_mapping(feed_id: str, body: TestBody, _: UserResponse = Depends(get_current_user_dep)):
    feed = await dal_feeds.get_feed(feed_id)
    if not feed:
        raise HTTPException(404, "Feed not found")

    mappings = body.mappings or feed["field_mappings"]
    records = (body.sample if isinstance(body.sample, list) else [body.sample])[:5]

    results = []
    for record in records:
        try:
            prop_data, ext_id = map_record(record, mappings)
            results.append({"input": record, "output": {**prop_data, "external_id": ext_id}, "error": None})
        except Exception as exc:
            results.append({"input": record, "output": None, "error": str(exc)})

    return {"results": results}


# ── Feed sync log ──────────────────────────────────────────────────────────────
@router.get("/{feed_id}/log")
async def feed_log(
    feed_id: str,
    limit: int = Query(20, le=100),
    _: UserResponse = Depends(get_current_user_dep),
):
    entries = await dal_feeds.list_sync_log(feed_id, limit)
    return {"entries": entries}
