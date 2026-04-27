"""Workflow rule execution engine — evaluates active rules and dispatches messages."""
from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

import backend.database as db

# ── Built-in seed rule ─────────────────────────────────────────────────────────
BUILTIN_RULE = {
    "rule_id": "builtin-overdue-nudge",
    "name": "Overdue Follow-up Nudge",
    "description": "Auto-sends a follow-up message when a task is overdue by the configured threshold.",
    "type": "overdue_followup",
    "active": False,
    "is_builtin": True,
    "config": {
        "threshold_minutes": 60,
        "channel": "sms",
        "template_id": "followup",
        "template_body": "Hi {lead_name}, this is {agent_name} from {company}. Just following up on your property enquiry. Are you available for a quick call? 🏠",
        "max_per_lead_per_day": 1,
    },
}


async def seed_builtin_rules() -> None:
    col = db.get_workflow_rules_collection()
    if not await col.find_one({"rule_id": BUILTIN_RULE["rule_id"]}):
        await col.insert_one({**BUILTIN_RULE, "created_at": datetime.now(timezone.utc), "created_by": "system"})


def fill_template(body: str, lead_name: str = "", agent_name: str = "", company: str = "PropNex") -> str:
    return (body
            .replace("{lead_name}", lead_name)
            .replace("{agent_name}", agent_name)
            .replace("{company}", company))


async def get_rate_limits() -> dict:
    col = db.get_workspace_config_collection()
    doc = await col.find_one({"key": "workflow_rate_limits"})
    if doc:
        return doc.get("value", {})
    return {"max_per_lead_per_day": 3, "max_per_lead_per_week": 10}


async def count_sent(lead_id: str, days: int, rule_id: Optional[str] = None) -> int:
    col = db.get_workflow_log_collection()
    since = datetime.now(timezone.utc) - timedelta(days=days)
    q: dict = {"lead_id": lead_id, "status": "sent", "executed_at": {"$gte": since}}
    if rule_id:
        q["rule_id"] = rule_id
    return await col.count_documents(q)


async def log_execution(
    rule: dict,
    lead_id: str,
    lead_name: str,
    phone: str,
    status: str,
    reason: str = "",
    twilio_sid: str = "",
    triggered_by: str = "system",
) -> None:
    col = db.get_workflow_log_collection()
    await col.insert_one({
        "log_id": str(uuid.uuid4()),
        "rule_id": rule["rule_id"],
        "rule_name": rule["name"],
        "lead_id": lead_id,
        "lead_name": lead_name,
        "channel": rule["config"].get("channel", "sms"),
        "to": phone,
        "status": status,
        "reason": reason,
        "twilio_sid": twilio_sid,
        "executed_at": datetime.now(timezone.utc),
        "triggered_by": triggered_by,
    })




async def list_rules() -> list[dict]:
    """List all workflow rules."""
    col = db.get_workflow_rules_collection()
    cursor = col.find({}).sort("created_at", -1)
    return await cursor.to_list(length=100)


async def get_rule(rule_id: str) -> Optional[dict]:
    """Get a single rule by ID."""
    col = db.get_workflow_rules_collection()
    return await col.find_one({"rule_id": rule_id})


async def create_rule(rule_data: dict, created_by: str) -> dict:
    """Create a new workflow rule."""
    col = db.get_workflow_rules_collection()
    rule = {
        **rule_data,
        "rule_id": str(uuid.uuid4()),
        "created_at": datetime.now(timezone.utc),
        "created_by": created_by,
        "is_builtin": False,
    }
    await col.insert_one(rule)
    return rule


async def update_rule(rule_id: str, updates: dict) -> bool:
    """Update an existing rule."""
    col = db.get_workflow_rules_collection()
    result = await col.update_one(
        {"rule_id": rule_id},
        {"$set": updates}
    )
    return result.modified_count > 0


async def delete_rule(rule_id: str) -> bool:
    """Delete a rule. Returns True if deleted, False if rule was built-in or not found."""
    col = db.get_workflow_rules_collection()
    rule = await col.find_one({"rule_id": rule_id})
    if not rule or rule.get("is_builtin"):
        return False
    result = await col.delete_one({"rule_id": rule_id})
    return result.deleted_count > 0


async def set_rate_limits(limits: dict) -> None:
    """Set workflow rate limits."""
    col = db.get_workspace_config_collection()
    await col.update_one(
        {"key": "workflow_rate_limits"},
        {"$set": {"value": limits}},
        upsert=True
    )


async def get_workflow_log(limit: int = 50) -> list[dict]:
    """Get workflow execution log."""
    col = db.get_workflow_log_collection()
    cursor = col.find({}).sort("executed_at", -1).limit(limit)
    return await cursor.to_list(length=limit)

async def run_all_active_rules(triggered_by: str) -> dict:
    """Execute all active workflow rules. Returns execution summary."""
    await seed_builtin_rules()
    rules_col = db.get_workflow_rules_collection()
    active_rules = [r async for r in rules_col.find({"active": True}, {"_id": 0})]

    if not active_rules:
        return {
            "processed": 0, "sent": 0, "skipped": 0, "errors": 0,
            "message": "No active rules. Enable at least one rule to run automation.",
        }

    twilio = await db.get_twilio_config_collection().find_one({"key": "twilio_main"}) or {}
    email_cfg = await db.get_twilio_config_collection().find_one({"key": "email_main"}) or {}

    has_twilio = bool(twilio.get("account_sid") and twilio.get("auth_token"))
    has_email = bool(email_cfg.get("api_key") and email_cfg.get("from_email"))

    if not has_twilio and not has_email:
        return {
            "processed": 0, "sent": 0, "skipped": 0, "errors": 0,
            "message": "No messaging providers configured. Set up Twilio or Email in Settings → Integrations.",
        }

    rate_limits = await get_rate_limits()
    now = datetime.now(timezone.utc)
    sent = skipped = errors = processed = 0

    for rule in active_rules:
        channel = rule["config"].get("channel", "sms")
        if channel == "sms" and (not has_twilio or not twilio.get("sms_enabled")):
            continue
        if channel == "whatsapp" and (not has_twilio or not twilio.get("whatsapp_enabled")):
            continue
        if channel == "email" and (not has_email or not email_cfg.get("enabled")):
            continue

        threshold_mins = rule["config"].get("threshold_minutes", 60)
        cutoff = now - timedelta(minutes=threshold_mins)

        overdue = await db.get_tasks_collection().find(
            {
                "lead_id": {"$exists": True, "$ne": ""},
                "status": {"$nin": ["done", "completed"]},
                "due_date": {"$lt": cutoff},
            },
            {"_id": 0},
        ).to_list(500)

        seen: set[str] = set()
        for task in overdue:
            lead_id = task.get("lead_id", "")
            if not lead_id or lead_id in seen:
                continue
            seen.add(lead_id)
            processed += 1

            lead = await db.get_leads_collection().find_one({"lead_id": lead_id}, {"_id": 0})
            if not lead or not lead.get("phone"):
                await log_execution(
                    rule, lead_id, lead.get("name", lead_id) if lead else lead_id,
                    "", "skipped", "No phone number on lead", triggered_by=triggered_by,
                )
                skipped += 1
                continue

            lead_name = lead.get("name", "")
            phone = lead.get("phone", "")

            day_sent = await count_sent(lead_id, days=1)
            if day_sent >= rate_limits.get("max_per_lead_per_day", 3):
                await log_execution(
                    rule, lead_id, lead_name, phone, "skipped",
                    f"Global daily limit reached ({rate_limits['max_per_lead_per_day']}/day)",
                    triggered_by=triggered_by,
                )
                skipped += 1
                continue

            week_sent = await count_sent(lead_id, days=7)
            if week_sent >= rate_limits.get("max_per_lead_per_week", 10):
                await log_execution(
                    rule, lead_id, lead_name, phone, "skipped",
                    f"Global weekly limit reached ({rate_limits['max_per_lead_per_week']}/week)",
                    triggered_by=triggered_by,
                )
                skipped += 1
                continue

            rule_day_sent = await count_sent(lead_id, days=1, rule_id=rule["rule_id"])
            max_rule_day = rule["config"].get("max_per_lead_per_day", 1)
            if rule_day_sent >= max_rule_day:
                await log_execution(
                    rule, lead_id, lead_name, phone, "skipped",
                    f"Rule daily limit reached ({max_rule_day}/day per this rule)",
                    triggered_by=triggered_by,
                )
                skipped += 1
                continue

            agent = await db.get_users_collection().find_one(
                {"user_id": lead.get("assigned_to")}, {"_id": 0}
            ) or {}
            body_text = fill_template(
                rule["config"].get("template_body", "Hi {lead_name}, this is {agent_name} from {company}."),
                lead_name=lead_name,
                agent_name=agent.get("name", "your agent"),
            )

            try:
                if channel == "email":
                    email_contact = lead.get("email", "")
                    if not email_contact:
                        raise Exception("Lead has no email address")
                    subject = rule["config"].get("template_subject", "Following up on your property enquiry")
                    from backend.routes.integrations import _text_to_html
                    html_body = _text_to_html(body_text)
                    if email_cfg.get("provider", "resend") == "resend":
                        import resend as _resend
                        _resend.api_key = email_cfg["api_key"]
                        params: dict = {
                            "from": f'{email_cfg.get("from_name","PropNex CRM")} <{email_cfg["from_email"]}>',
                            "to": [email_contact],
                            "subject": subject,
                            "html": html_body,
                        }
                        result = await asyncio.to_thread(_resend.Emails.send, params)
                        msg_id = result.get("id", "") if isinstance(result, dict) else getattr(result, "id", "")
                    else:
                        import sendgrid as _sg
                        from sendgrid.helpers.mail import Mail
                        message = Mail(
                            from_email=(email_cfg["from_email"], email_cfg.get("from_name", "PropNex CRM")),
                            to_emails=email_contact, subject=subject, html_content=html_body,
                        )
                        resp = await asyncio.to_thread(_sg.SendGridAPIClient(email_cfg["api_key"]).send, message)
                        msg_id = resp.headers.get("X-Message-Id", "")
                    await log_execution(rule, lead_id, lead_name, email_contact, "sent",
                                        twilio_sid=msg_id, triggered_by=triggered_by)
                    await db.get_activities_collection().insert_one({
                        "activity_id": str(uuid.uuid4()),
                        "lead_id": lead_id, "type": "email",
                        "description": f"[Auto] {subject}: {body_text[:80]}",
                        "metadata": {"channel": "email", "email_id": msg_id, "rule": rule["name"]},
                        "created_by": "system", "created_at": now,
                    })
                else:
                    from twilio.rest import Client
                    client = Client(twilio["account_sid"], twilio["auth_token"])
                    if channel == "sms":
                        msg = await asyncio.to_thread(
                            client.messages.create, from_=twilio.get("sms_from", ""), to=phone, body=body_text)
                    else:
                        to_wa = f"whatsapp:{phone}" if not phone.startswith("whatsapp:") else phone
                        msg = await asyncio.to_thread(
                            client.messages.create,
                            from_=twilio.get("whatsapp_from", "whatsapp:+14155238886"),
                            to=to_wa, body=body_text,
                        )
                    await log_execution(rule, lead_id, lead_name, phone, "sent",
                                        twilio_sid=msg.sid, triggered_by=triggered_by)
                    await db.get_activities_collection().insert_one({
                        "activity_id": str(uuid.uuid4()),
                        "lead_id": lead_id, "type": channel,
                        "description": f"[Auto] {body_text}",
                        "metadata": {"channel": channel, "twilio_sid": msg.sid, "rule": rule["name"]},
                        "created_by": "system", "created_at": now,
                    })

                sent += 1

            except Exception as exc:
                await log_execution(rule, lead_id, lead_name, phone, "error",
                                    str(exc)[:300], triggered_by=triggered_by)
                errors += 1

    return {
        "processed": processed,
        "sent": sent,
        "skipped": skipped,
        "errors": errors,
        "message": f"Processed {processed} leads — {sent} sent, {skipped} skipped, {errors} errors",
    }
