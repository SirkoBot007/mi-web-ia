"""Dashboard analytics and stats endpoint."""
from __future__ import annotations

from fastapi import APIRouter, Depends

from backend.dal import dashboard as dal_dashboard
from backend.dependencies import get_current_user_dep
from backend.models.responses import UserResponse

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/weekly-trend")
async def weekly_trend(current_user: UserResponse = Depends(get_current_user_dep)):
    """Return new leads count per day for the last 7 days."""
    lead_filter: dict = {}
    if current_user.role == "agent":
        lead_filter["assigned_to"] = current_user.user_id
    return await dal_dashboard.get_weekly_trend(lead_filter)


@router.get("/stats")
async def get_stats(current_user: UserResponse = Depends(get_current_user_dep)):
    lead_filter: dict = {}
    task_filter: dict = {}
    deal_filter: dict = {}
    if current_user.role == "agent":
        lead_filter["assigned_to"] = current_user.user_id
        task_filter["assigned_to"] = current_user.user_id
        deal_filter["agent_id"] = current_user.user_id

    return await dal_dashboard.get_stats(
        lead_filter=lead_filter,
        task_filter=task_filter,
        deal_filter=deal_filter,
        role=current_user.role,
        user_id=current_user.user_id,
    )
