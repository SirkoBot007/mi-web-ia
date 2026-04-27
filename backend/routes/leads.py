"""Leads management routes with RBAC, assignment, and CSV/XLSX import."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from typing import Optional

from backend.dal import crm_leads as dal
from backend.dependencies import get_current_user_dep, require_manager
from backend.models.crm import (
    AssignLeadRequest,
    BulkAssignRequest,
    LeadCreate,
    LeadUpdate,
    RoundRobinRequest,
)
from backend.models.responses import UserResponse
from backend.services.crm_leads_service import (
    build_lead_query,
    create_lead_with_deal,
    import_leads,
    round_robin_assign,
)

router = APIRouter(prefix="/api/leads", tags=["leads"])


@router.get("")
async def list_leads(
    status: Optional[str] = Query(None),
    source: Optional[str] = Query(None),
    assigned_to: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: UserResponse = Depends(get_current_user_dep),
):
    extra: dict = {}
    if status:
        extra["status"] = status
    if source:
        extra["source"] = source
    if assigned_to and current_user.role != "agent":
        extra["assigned_to"] = assigned_to
    if search:
        extra["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
        ]
    query = build_lead_query(current_user.role, current_user.user_id, extra)
    items, total = await dal.list_leads(query, page, limit)
    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "pages": max(1, (total + limit - 1) // limit),
    }


@router.post("", status_code=201)
async def create_lead(
    body: LeadCreate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    return await create_lead_with_deal(body.model_dump(), current_user.role, current_user.user_id)


@router.get("/import-template")
async def download_template(current_user: UserResponse = Depends(get_current_user_dep)):
    return {
        "headers": ["name", "email", "phone", "budget_min", "budget_max", "preferred_type", "preferred_location", "preferred_bedrooms", "notes"],
        "sample": [
            {"name": "John Doe", "email": "john@example.com", "phone": "+1-555-0100", "budget_min": "500000", "budget_max": "800000", "preferred_type": "house", "preferred_location": "Downtown", "preferred_bedrooms": "3", "notes": "Ready to buy"},
        ],
    }


@router.get("/{lead_id}")
async def get_lead(
    lead_id: str,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    doc = await dal.get_lead_by_id(lead_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Lead not found")
    if current_user.role == "agent" and doc.get("assigned_to") != current_user.user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    return doc


@router.put("/{lead_id}")
async def update_lead(
    lead_id: str,
    body: LeadUpdate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    doc = await dal.get_lead_by_id(lead_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Lead not found")
    if current_user.role == "agent" and doc.get("assigned_to") != current_user.user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    return await dal.update_lead(lead_id, updates)


@router.delete("/{lead_id}")
async def delete_lead(
    lead_id: str,
    current_user: UserResponse = Depends(require_manager),
):
    deleted = await dal.delete_lead(lead_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Lead not found")
    return {"message": "Lead deleted"}


@router.post("/{lead_id}/assign")
async def assign_lead(
    lead_id: str,
    body: AssignLeadRequest,
    current_user: UserResponse = Depends(require_manager),
):
    matched = await dal.assign_lead(lead_id, body.agent_id)
    if not matched:
        raise HTTPException(status_code=404, detail="Lead not found")
    return {"message": "Lead assigned"}


@router.post("/bulk-assign")
async def bulk_assign(
    body: BulkAssignRequest,
    current_user: UserResponse = Depends(require_manager),
):
    updated = await dal.bulk_assign(body.lead_ids, body.agent_id)
    return {"updated": updated}


@router.post("/round-robin-assign")
async def round_robin_assign_endpoint(
    body: RoundRobinRequest,
    current_user: UserResponse = Depends(require_manager),
):
    if not body.agent_ids:
        raise HTTPException(status_code=400, detail="No agents provided")
    updated = await round_robin_assign(body.lead_ids, body.agent_ids)
    return {"updated": updated}


@router.post("/import")
async def import_csv(
    file: UploadFile = File(...),
    current_user: UserResponse = Depends(require_manager),
):
    content = await file.read()
    return await import_leads(content, file.filename or "")
