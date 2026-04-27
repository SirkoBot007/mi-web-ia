"""Business-logic service for lead operations."""
from __future__ import annotations

import csv
import io
import uuid
from datetime import datetime, timezone
from typing import Any, List, Optional

from openpyxl import load_workbook

import backend.database as db
from backend.dal import crm_leads as dal


def build_lead_query(role: str, user_id: str, extra: dict) -> dict:
    """Build a MongoDB query dict, enforcing agent-scoping if needed."""
    query = dict(extra)
    if role == "agent":
        query["assigned_to"] = user_id
    return query


async def create_lead_with_deal(data: dict, role: str, user_id: str) -> dict:
    """Create a lead document and auto-insert a pipeline deal at 'inquiry' stage."""
    assigned_to = data.get("assigned_to")
    if not assigned_to and role == "agent":
        assigned_to = user_id
    data["assigned_to"] = assigned_to

    lead = await dal.create_lead(data)

    now = datetime.now(timezone.utc)
    deal_doc = {
        "deal_id": str(uuid.uuid4()),
        "lead_id": lead["lead_id"],
        "property_id": None,
        "title": f"Deal — {data.get('name', '')}",
        "stage": "inquiry",
        "value": data.get("budget_max"),
        "probability": None,
        "notes": None,
        "agent_id": assigned_to,
        "created_at": now,
        "updated_at": now,
    }
    await db.get_deals_collection().insert_one(deal_doc)
    return lead


async def round_robin_assign(lead_ids: list[str], agent_ids: list[str]) -> int:
    """Assign leads to agents in round-robin fashion. Returns count of updated leads."""
    now = datetime.now(timezone.utc)
    updated = 0
    for i, lead_id in enumerate(lead_ids):
        agent_id = agent_ids[i % len(agent_ids)]
        r = await db.get_leads_collection().update_one(
            {"lead_id": lead_id},
            {"$set": {"assigned_to": agent_id, "updated_at": now}},
        )
        updated += r.modified_count
    return updated


async def parse_import_file(content: bytes, filename: str) -> list[dict]:
    """Parse CSV or XLSX upload content and return a list of row dicts."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext in ("xlsx", "xls"):
        wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        ws = wb.active
        all_rows = list(ws.iter_rows(values_only=True))
        wb.close()
        if not all_rows:
            return []
        headers = [str(h).strip() if h is not None else "" for h in all_rows[0]]
        return [
            {headers[j]: (str(cell) if cell is not None else "") for j, cell in enumerate(row) if j < len(headers)}
            for row in all_rows[1:]
        ]
    text = content.decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(text)))


def _parse_float(val: Any) -> Optional[float]:
    try:
        return float(str(val).replace(",", "").strip()) if val else None
    except (ValueError, TypeError):
        return None


def _parse_int(val: Any) -> Optional[int]:
    try:
        return int(str(val).strip()) if val else None
    except (ValueError, TypeError):
        return None


async def import_leads(content: bytes, filename: str) -> dict:
    """Import leads from a CSV or XLSX file; return {created, errors}."""
    rows = await parse_import_file(content, filename)
    now = datetime.now(timezone.utc)
    MAX_ROWS = 5000
    BATCH_SIZE = 100
    created = 0
    errors: List[str] = []
    batch: list = []

    for i, row in enumerate(rows):
        if i >= MAX_ROWS:
            break
        try:
            name = row.get("name") or row.get("Name") or ""
            if not name:
                errors.append(f"Row {i + 2}: missing name")
                continue
            doc = {
                "lead_id": str(uuid.uuid4()),
                "name": name.strip()[:200],
                "email": ((row.get("email") or row.get("Email") or "").strip() or None),
                "phone": ((row.get("phone") or row.get("Phone") or "").strip() or None),
                "source": "csv_import",
                "status": "new",
                "budget_min": _parse_float(row.get("budget_min") or row.get("Budget Min")),
                "budget_max": _parse_float(row.get("budget_max") or row.get("Budget Max")),
                "preferred_type": ((row.get("preferred_type") or row.get("Property Type") or "").strip() or None),
                "preferred_location": ((row.get("preferred_location") or row.get("Location") or "").strip() or None),
                "preferred_bedrooms": _parse_int(row.get("preferred_bedrooms") or row.get("Bedrooms")),
                "assigned_to": None,
                "ai_score": None,
                "notes": ((row.get("notes") or row.get("Notes") or "").strip() or None),
                "created_at": now,
                "updated_at": now,
            }
            batch.append(doc)
            if len(batch) >= BATCH_SIZE:
                created += await dal.insert_many_leads(batch)
                batch = []
        except Exception as e:
            errors.append(f"Row {i + 2}: {str(e)}")

    if batch:
        created += await dal.insert_many_leads(batch)

    return {"created": created, "errors": errors}
