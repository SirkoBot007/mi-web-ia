"""Admin DAL: aggregate CRM dashboard stats and paginated user listings."""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone

import backend.database as db
from backend.models import PaginatedResponse, StatsResponse

from backend.dal.leads import _paginated_query


async def _count_since(collection, date_field: str, since: datetime) -> int:
    """Count documents with date_field >= since."""
    return await collection.count_documents({date_field: {"$gte": since}})


async def get_stats() -> StatsResponse:
    """Return CRM totals + 7-day deltas using asyncio.gather for parallelism."""
    seven_days_ago = datetime.now(timezone.utc) - timedelta(days=7)

    leads_col = db.get_leads_collection()
    props_col = db.get_properties_collection()
    deals_col = db.get_deals_collection()
    users_col = db.get_users_collection()
    tasks_col = db.get_tasks_collection()

    (
        total_leads,
        total_properties,
        total_deals,
        total_users,
        total_tasks,
        leads_7d,
        properties_7d,
        users_7d,
    ) = await asyncio.gather(
        leads_col.count_documents({}),
        props_col.count_documents({}),
        deals_col.count_documents({}),
        users_col.count_documents({}),
        tasks_col.count_documents({}),
        _count_since(leads_col, "created_at", seven_days_ago),
        _count_since(props_col, "created_at", seven_days_ago),
        _count_since(users_col, "created_at", seven_days_ago),
    )

    return StatsResponse(
        total_leads=total_leads,
        total_properties=total_properties,
        total_deals=total_deals,
        total_users=total_users,
        total_tasks=total_tasks,
        leads_7d=leads_7d,
        properties_7d=properties_7d,
        users_7d=users_7d,
    )


async def get_paginated_users(
    search: str, page: int, limit: int
) -> PaginatedResponse:
    return await _paginated_query(
        db.get_users_collection(),
        search,
        ["name", "email"],
        page,
        limit,
        projection={"_id": 0, "password_hash": 0, "search_terms": 0},
    )
