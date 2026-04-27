"""Automated Follow-up Workflow Engine — Phase 5."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.dependencies import get_current_user_dep, require_admin
from backend.models.responses import UserResponse
from backend.services.workflows_service import (
    create_rule,
    delete_rule,
    get_rate_limits,
    get_rule,
    get_workflow_log,
    list_rules,
    run_all_active_rules,
    seed_builtin_rules,
    set_rate_limits,
    update_rule,
)

router = APIRouter(prefix="/api/workflows", tags=["workflows"])


def _iso(val) -> str:
    if isinstance(val, datetime):
        return val.isoformat()
    return str(val) if val else ""


def _clean(doc: dict) -> dict:
    doc = dict(doc)
    doc.pop("_id", None)
    for k, v in doc.items():
        if isinstance(v, datetime):
            doc[k] = v.isoformat()
    return doc


# ── Rules CRUD ─────────────────────────────────────────────────────────────────
@router.get("/rules")
async def list_rules_endpoint(current_user: UserResponse = Depends(get_current_user_dep)):
    if current_user.role not in ("admin", "manager"):
        raise HTTPException(status_code=403, detail="Admin or Manager access required")
    await seed_builtin_rules()
    rules = await list_rules()
    return {"rules": [_clean(r) for r in rules]}


class RuleConfigBody(BaseModel):
    threshold_minutes: int = 60
    channel: str = "sms"
    template_id: str = "followup"
    template_body: str = ""
    max_per_lead_per_day: int = 1


class CreateRuleBody(BaseModel):
    name: str
    description: str = ""
    config: RuleConfigBody


@router.post("/rules")
async def create_rule_endpoint(body: CreateRuleBody, current_user: UserResponse = Depends(require_admin)):
    rule_data = {
        "name": body.name,
        "description": body.description,
        "type": "overdue_followup",
        "active": False,
        "config": body.config.model_dump(),
    }
    rule = await create_rule(rule_data, current_user.user_id)
    return _clean(rule)


class UpdateRuleBody(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    active: Optional[bool] = None
    config: Optional[RuleConfigBody] = None


@router.put("/rules/{rule_id}")
async def update_rule_endpoint(rule_id: str, body: UpdateRuleBody, current_user: UserResponse = Depends(require_admin)):
    updates: dict = {}
    if body.name is not None:
        updates["name"] = body.name
    if body.description is not None:
        updates["description"] = body.description
    if body.active is not None:
        updates["active"] = body.active
    if body.config is not None:
        updates["config"] = body.config.model_dump()
    if not updates:
        raise HTTPException(status_code=400, detail="Nothing to update")
    success = await update_rule(rule_id, updates)
    if not success:
        raise HTTPException(status_code=404, detail="Rule not found")
    return {"message": "Updated"}


@router.delete("/rules/{rule_id}")
async def delete_rule_endpoint(rule_id: str, current_user: UserResponse = Depends(require_admin)):
    success = await delete_rule(rule_id)
    if not success:
        rule = await get_rule(rule_id)
        if not rule:
            raise HTTPException(status_code=404, detail="Rule not found")
        if rule.get("is_builtin"):
            raise HTTPException(status_code=400, detail="Cannot delete built-in rules")
    return {"message": "Deleted"}


# ── Rate limits ────────────────────────────────────────────────────────────────
@router.get("/rate-limits")
async def get_rate_limits_endpoint(current_user: UserResponse = Depends(get_current_user_dep)):
    return await get_rate_limits()


class RateLimitsBody(BaseModel):
    max_per_lead_per_day: int = 3
    max_per_lead_per_week: int = 10


@router.put("/rate-limits")
async def update_rate_limits(body: RateLimitsBody, current_user: UserResponse = Depends(require_admin)):
    await set_rate_limits(body.model_dump())
    return {"message": "Rate limits updated"}


# ── Run engine ─────────────────────────────────────────────────────────────────
@router.post("/run")
async def run_workflows(current_user: UserResponse = Depends(get_current_user_dep)):
    """Manually trigger all active rules. Returns execution summary."""
    if current_user.role not in ("admin", "manager"):
        raise HTTPException(status_code=403, detail="Admin or Manager access required")
    return await run_all_active_rules(triggered_by=current_user.user_id)


# ── Execution log ──────────────────────────────────────────────────────────────
@router.get("/log")
async def get_log_endpoint(
    limit: int = 100,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    if current_user.role not in ("admin", "manager"):
        raise HTTPException(status_code=403, detail="Admin or Manager access required")
    items = await get_workflow_log(limit)
    return {"items": [_clean(doc) for doc in items], "total": len(items)}
