"""Data access layer for leads: contacts, inquiries, and newsletter subscribers."""
from __future__ import annotations

import math
import uuid
from datetime import datetime, timezone
from typing import Optional

import backend.database as db
from backend.core.search import build_search_query, build_search_terms
from backend.models import PaginatedResponse


async def create_contact(
    name: str,
    email: str,
    phone: str,
    inquiry_type: str,
    message: str,
) -> None:
    """Insert a contact inquiry into the contact_inquiries collection."""
    doc = {
        "id": str(uuid.uuid4()),
        "name": name,
        "email": email,
        "phone": phone,
        "inquiry_type": inquiry_type,
        "message": message,
        "created_at": datetime.now(timezone.utc),
    }
    doc["search_terms"] = build_search_terms(name, email, phone, inquiry_type, message)
    await db.get_contact_inquiries_collection().insert_one(doc)



async def create_inquiry(
    name: str,
    email: str,
    phone: str,
    inquiry_type: str,
    message: str,
    fields: Optional[dict] = None,
) -> None:
    """Insert a generic inquiry with optional freeform fields."""
    doc = {
        "id": str(uuid.uuid4()),
        "name": name,
        "email": email,
        "phone": phone,
        "inquiry_type": inquiry_type,
        "message": message,
        "fields": fields or {},
        "created_at": datetime.now(timezone.utc),
    }
    doc["search_terms"] = build_search_terms(name, email, phone, inquiry_type, message, fields)
    await db.get_inquiries_collection().insert_one(doc)


async def create_newsletter(email: str) -> None:
    """Insert a newsletter subscription. Caller should check for duplicates first."""
    doc = {
        "id": str(uuid.uuid4()),
        "email": email,
        "subscribed_at": datetime.now(timezone.utc),
    }
    doc["search_terms"] = build_search_terms(email)
    await db.get_newsletters_collection().insert_one(doc)


async def get_newsletter_by_email(email: str) -> Optional[dict]:
    """Check if an email is already subscribed. Returns doc or None."""
    return await db.get_newsletters_collection().find_one({"email": email})


async def _paginated_query(
    collection,
    search: str,
    search_fields: list[str],
    page: int,
    limit: int,
    sort_field: str = "created_at",
    projection: Optional[dict] = None,
) -> PaginatedResponse:
    """Shared paginated query helper. Supports search_terms.$all with $regex fallback for legacy docs."""
    # Default projection strips MongoDB's _id and search_terms from responses.
    if projection is None:
        projection = {"_id": 0, "search_terms": 0}
    query = {}
    if search:
        # Try text index first (search_q), fall back to regex on individual fields
        search_q = build_search_query(search)
        regex_query = {"$or": [{field: {"$regex": search, "$options": "i"}} for field in search_fields]}
        if search_q:
            query = {"$or": [search_q, regex_query]}
        else:
            query = regex_query

    total = await collection.count_documents(query)
    pages = max(1, math.ceil(total / limit))
    skip = (page - 1) * limit

    cursor = collection.find(query, projection).sort(sort_field, -1).skip(skip).limit(limit)
    items = await cursor.to_list(length=limit)

    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        pages=pages,
    )


async def get_paginated_contacts(
    search: str, page: int, limit: int
) -> PaginatedResponse:
    """Paginated contact inquiries, searchable by name/email/phone/message."""
    return await _paginated_query(
        db.get_contact_inquiries_collection(),
        search,
        ["name", "email", "phone", "message"],
        page,
        limit,
    )



async def get_paginated_inquiries(
    search: str, page: int, limit: int
) -> PaginatedResponse:
    """Paginated generic inquiries, searchable by name/email/phone/type."""
    return await _paginated_query(
        db.get_inquiries_collection(),
        search,
        ["name", "email", "phone", "inquiry_type"],
        page,
        limit,
    )


async def get_paginated_newsletters(
    search: str, page: int, limit: int
) -> PaginatedResponse:
    """Paginated newsletter subscribers, searchable by email."""
    return await _paginated_query(
        db.get_newsletters_collection(),
        search,
        ["email"],
        page,
        limit,
        sort_field="subscribed_at",
    )
