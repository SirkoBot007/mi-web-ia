"""Tasks and follow-up routes with overdue detection."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from backend.dal.helpers import clean_doc
from backend.dependencies import get_current_user_dep
from backend.models.crm import TaskCreate, TaskUpdate
from backend.models.responses import UserResponse
import backend.database as db

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


def _compute_status(doc: dict) -> dict:
    """Auto-update task status to overdue if past due_date and still pending."""
    due = doc.get("due_date")
    if doc.get("status") == "pending" and due:
        # Normalise to naive UTC for comparison
        if hasattr(due, "tzinfo") and due.tzinfo is not None:
            due_cmp = due.replace(tzinfo=None)
        else:
            due_cmp = due
        if due_cmp < datetime.utcnow():
            doc["status"] = "overdue"
    return doc


@router.get("")
async def list_tasks(
    status: Optional[str] = Query(None),
    type: Optional[str] = Query(None),
    assigned_to: Optional[str] = Query(None),
    lead_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    current_user: UserResponse = Depends(get_current_user_dep),
):
    query: dict = {}
    if status:
        query["status"] = status
    if type:
        query["type"] = type
    if lead_id:
        query["lead_id"] = lead_id
    if assigned_to:
        query["assigned_to"] = assigned_to
    elif current_user.role == "agent":
        query["assigned_to"] = current_user.user_id

    col = db.get_tasks_collection()
    total = await col.count_documents(query)
    cursor = col.find(query).sort("due_date", 1).skip((page - 1) * limit).limit(limit)
    items = [_compute_status(clean_doc(doc)) async for doc in cursor]
    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "pages": max(1, (total + limit - 1) // limit),
    }


@router.post("", status_code=201)
async def create_task(
    body: TaskCreate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    now = datetime.now(timezone.utc)
    doc = {
        "task_id": str(uuid.uuid4()),
        **body.model_dump(),
        "status": "pending",
        "created_by": current_user.user_id,
        "created_at": now,
        "updated_at": now,
    }
    await db.get_tasks_collection().insert_one(doc)
    return _compute_status(clean_doc(doc))


@router.get("/{task_id}")
async def get_task(
    task_id: str,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    doc = await db.get_tasks_collection().find_one({"task_id": task_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Task not found")
    return _compute_status(clean_doc(doc))


def _task_filter(task_id: str, user: UserResponse) -> dict:
    """Build query that enforces ownership for agents."""
    q = {"task_id": task_id}
    if user.role == "agent":
        q["assigned_to"] = user.user_id
    return q


@router.put("/{task_id}")
async def update_task(
    task_id: str,
    body: TaskUpdate,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updates["updated_at"] = datetime.now(timezone.utc)
    result = await db.get_tasks_collection().update_one(
        _task_filter(task_id, current_user), {"$set": updates}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    doc = await db.get_tasks_collection().find_one({"task_id": task_id})
    return _compute_status(clean_doc(doc))


@router.put("/{task_id}/complete")
async def complete_task(
    task_id: str,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    result = await db.get_tasks_collection().update_one(
        _task_filter(task_id, current_user),
        {"$set": {"status": "completed", "updated_at": datetime.now(timezone.utc)}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    doc = await db.get_tasks_collection().find_one({"task_id": task_id})
    return clean_doc(doc)


@router.delete("/{task_id}")
async def delete_task(
    task_id: str,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    result = await db.get_tasks_collection().delete_one(_task_filter(task_id, current_user))
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"message": "Task deleted"}
