"""Data-access layer for dashboard analytics queries."""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone

import backend.database as db

ACTIVE_STAGES = ["inquiry", "viewing", "offer", "negotiation", "contract"]


async def get_weekly_trend(lead_filter: dict) -> list[dict]:
    now = datetime.now(timezone.utc)
    week_start = (now - timedelta(days=6)).replace(hour=0, minute=0, second=0, microsecond=0)
    match_filter = {**lead_filter, "created_at": {"$gte": week_start}}
    agg = await db.get_leads_collection().aggregate([
        {"$match": match_filter},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}},
            "count": {"$sum": 1},
        }},
    ]).to_list(7)
    counts_by_date = {r["_id"]: r["count"] for r in agg}

    result = []
    for i in range(6, -1, -1):
        day = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        key = day.strftime("%Y-%m-%d")
        result.append({"date": day.strftime("%b %d"), "leads": counts_by_date.get(key, 0)})
    return result


async def get_stats(
    lead_filter: dict,
    task_filter: dict,
    deal_filter: dict,
    role: str,
    user_id: str,
) -> dict:
    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)
    month_ago = now - timedelta(days=30)

    leads_col = db.get_leads_collection()
    props_col = db.get_properties_collection()
    deals_col = db.get_deals_collection()
    tasks_col = db.get_tasks_collection()

    (
        total_leads,
        new_leads,
        total_properties,
        available_properties,
        overdue_tasks,
        pending_tasks,
    ) = await asyncio.gather(
        leads_col.count_documents(lead_filter),
        leads_col.count_documents({**lead_filter, "created_at": {"$gte": week_ago}}),
        props_col.count_documents({}),
        props_col.count_documents({"status": "available"}),
        tasks_col.count_documents({**task_filter, "status": "pending", "due_date": {"$lt": now}}),
        tasks_col.count_documents({**task_filter, "status": "pending"}),
    )

    pipeline_agg, won_agg = await asyncio.gather(
        deals_col.aggregate([
            {"$match": {**deal_filter, "stage": {"$in": ACTIVE_STAGES}, "value": {"$ne": None}}},
            {"$group": {"_id": None, "total": {"$sum": {"$ifNull": ["$value", 0]}}}},
        ]).to_list(1),
        deals_col.aggregate([
            {"$match": {**deal_filter, "stage": "closed_won", "updated_at": {"$gte": month_ago}, "value": {"$ne": None}}},
            {"$group": {"_id": None, "total": {"$sum": {"$ifNull": ["$value", 0]}}}},
        ]).to_list(1),
    )
    pipeline_value = pipeline_agg[0]["total"] if pipeline_agg else 0.0
    won_value = won_agg[0]["total"] if won_agg else 0.0

    status_agg, source_agg = await asyncio.gather(
        leads_col.aggregate([
            {"$match": lead_filter} if lead_filter else {"$match": {}},
            {"$group": {"_id": "$status", "count": {"$sum": 1}}},
        ]).to_list(20),
        leads_col.aggregate([
            {"$match": lead_filter} if lead_filter else {"$match": {}},
            {"$group": {"_id": "$source", "count": {"$sum": 1}}},
        ]).to_list(20),
    )
    status_breakdown = {r["_id"]: r["count"] for r in status_agg if r["_id"]}
    source_breakdown = {r["_id"]: r["count"] for r in source_agg if r["_id"] and r["count"] > 0}

    recent_leads = []
    async for doc in leads_col.find(
        lead_filter,
        {"_id": 0, "lead_id": 1, "name": 1, "email": 1, "status": 1, "source": 1, "ai_score": 1, "created_at": 1},
    ).sort("created_at", -1).limit(5):
        recent_leads.append(doc)

    recent_activities = []
    async for doc in db.get_activities_collection().find({}, {"_id": 0}).sort("created_at", -1).limit(5):
        recent_activities.append(doc)

    # Role-specific extras
    my_won_leads = 0
    team_member_count = 0
    team_won_leads = 0
    conversion_rate = 0.0

    if role == "agent":
        won = await leads_col.count_documents({**lead_filter, "status": "won"})
        my_won_leads = won
        conversion_rate = round((won / total_leads * 100) if total_leads > 0 else 0, 1)
    elif role == "manager":
        team_member_count = await db.get_users_collection().count_documents({"role": "agent"})
        team_won_leads = await leads_col.count_documents({"status": "won"})

    return {
        "total_leads": total_leads,
        "new_leads_this_week": new_leads,
        "total_properties": total_properties,
        "available_properties": available_properties,
        "pipeline_value": pipeline_value,
        "won_value_this_month": won_value,
        "overdue_tasks": overdue_tasks,
        "pending_tasks": pending_tasks,
        "status_breakdown": status_breakdown,
        "source_breakdown": source_breakdown,
        "recent_leads": recent_leads,
        "recent_activities": recent_activities,
        "my_won_leads": my_won_leads,
        "conversion_rate": conversion_rate,
        "team_member_count": team_member_count,
        "team_won_leads": team_won_leads,
    }
