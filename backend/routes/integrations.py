"""Twilio SMS & WhatsApp + Email (SendGrid/Resend) integration routes."""
from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.dependencies import get_current_user_dep, require_admin
from backend.models.responses import UserResponse
import backend.database as db

router = APIRouter(prefix="/api/integrations", tags=["integrations"])

# ── SMS / WhatsApp templates ───────────────────────────────────────────────────
TEMPLATES = {
    "sms": [
        {"id": "followup", "name": "Follow-up", "body": "Hi {lead_name}, this is {agent_name} from {company}. Just following up on your property enquiry. Are you available for a quick call? 🏠"},
        {"id": "viewing", "name": "Viewing Confirmation", "body": "Hi {lead_name}, your viewing at {property_address} is confirmed for {date} at {time}. — {agent_name}, {company}"},
        {"id": "new_listing", "name": "New Listing Alert", "body": "Hi {lead_name}, we just listed a property matching your criteria! Reach out to {agent_name} at {company} to arrange a viewing 🔑"},
    ],
    "whatsapp": [
        {"id": "welcome", "name": "Welcome Message", "body": "Welcome to {company}, {lead_name}! 👋 I'm {agent_name}, your dedicated property consultant. Ready to find your perfect home? 🏡"},
        {"id": "followup", "name": "Follow-up Check-in", "body": "Hi {lead_name}, {agent_name} from {company} here 👋 Just checking in on your property search. Any questions I can help with? 🏠"},
    ],
}

# ── Email templates ────────────────────────────────────────────────────────────
EMAIL_TEMPLATES = [
    {
        "id": "followup",
        "name": "Follow-up",
        "subject": "Following up on your property enquiry",
        "body": "Hi {lead_name},\n\nThis is {agent_name} from {company}. I'm following up on your recent property enquiry.\n\nI'd love to arrange a viewing or a quick call at your convenience.\n\nBest regards,\n{agent_name}\n{company}",
    },
    {
        "id": "viewing",
        "name": "Viewing Confirmation",
        "subject": "Your Property Viewing is Confirmed",
        "body": "Hi {lead_name},\n\nGreat news! Your property viewing at {property_address} is confirmed.\n\nPlease don't hesitate to reach out if you need to reschedule or have any questions.\n\nSee you soon!\n{agent_name}\n{company}",
    },
    {
        "id": "new_listing",
        "name": "New Listing Alert",
        "subject": "New property matching your search!",
        "body": "Hi {lead_name},\n\nExciting news! We've just listed a new property that matches your search criteria.\n\nI'd love to tell you more and arrange a viewing. Feel free to reply to this email.\n\nBest regards,\n{agent_name}\n{company}",
    },
]

_DOC_KEY = "twilio_main"
_EMAIL_KEY = "email_main"


# ── Twilio helpers ─────────────────────────────────────────────────────────────
async def _get_config() -> Optional[dict]:
    doc = await db.get_twilio_config_collection().find_one({"key": _DOC_KEY})
    if doc:
        doc.pop("_id", None)
    return doc


def _make_client(config: dict):
    """Create a Twilio REST client from stored config."""
    try:
        from twilio.rest import Client
        return Client(config["account_sid"], config["auth_token"])
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Twilio client error: {exc}")


async def _log_message(lead_id: str, channel: str, body: str, to: str, sid: str, user_id: str):
    """Log sent message as an activity entry on the lead timeline."""
    act = {
        "activity_id": str(uuid.uuid4()),
        "lead_id": lead_id,
        "type": channel,  # "sms" or "whatsapp"
        "description": body,
        "metadata": {"to": to, "twilio_sid": sid, "channel": channel},
        "created_by": user_id,
        "created_at": datetime.now(timezone.utc),
    }
    await db.get_activities_collection().insert_one(act)


# ── Config endpoints (admin only) ─────────────────────────────────────────────
@router.get("/twilio/config")
async def get_twilio_config(current_user: UserResponse = Depends(get_current_user_dep)):
    """Return current Twilio config (auth_token masked). Any auth user can read enabled status."""
    doc = await _get_config()
    if not doc:
        return {
            "configured": False,
            "sms_enabled": False,
            "whatsapp_enabled": False,
            "account_sid": "",
            "sms_from": "",
            "whatsapp_from": "whatsapp:+14155238886",
        }
    response = {k: v for k, v in doc.items() if k not in ("_id", "auth_token", "key")}
    response["configured"] = bool(doc.get("account_sid") and doc.get("auth_token"))
    # Only admins see if token is set
    if current_user.role == "admin":
        response["auth_token_set"] = bool(doc.get("auth_token"))
    return response


class TwilioConfigBody(BaseModel):
    account_sid: str
    auth_token: str  # may be empty string to keep existing
    sms_enabled: bool = False
    sms_from: str = ""
    whatsapp_enabled: bool = False
    whatsapp_from: str = "whatsapp:+14155238886"


@router.post("/twilio/config")
async def save_twilio_config(body: TwilioConfigBody, current_user: UserResponse = Depends(require_admin)):
    """Save Twilio credentials (admin only)."""
    col = db.get_twilio_config_collection()
    existing = await _get_config()
    # Don't overwrite token if empty string sent (mask preservation)
    auth_token = body.auth_token if body.auth_token.strip() else (existing or {}).get("auth_token", "")
    await col.update_one(
        {"key": _DOC_KEY},
        {"$set": {
            "key": _DOC_KEY,
            "account_sid": body.account_sid.strip(),
            "auth_token": auth_token,
            "sms_enabled": body.sms_enabled,
            "sms_from": body.sms_from.strip(),
            "whatsapp_enabled": body.whatsapp_enabled,
            "whatsapp_from": body.whatsapp_from.strip(),
            "updated_at": datetime.now(timezone.utc),
        }},
        upsert=True,
    )
    return {"message": "Twilio configuration saved"}


@router.post("/twilio/test")
async def test_connection(current_user: UserResponse = Depends(require_admin)):
    """Test Twilio credentials by fetching account details."""
    config = await _get_config()
    if not config or not config.get("account_sid") or not config.get("auth_token"):
        raise HTTPException(status_code=400, detail="Twilio credentials not configured")
    try:
        client = _make_client(config)
        account = client.api.accounts(config["account_sid"]).fetch()
        return {"status": "ok", "account_name": account.friendly_name, "account_status": account.status}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Connection failed: {exc}")


# ── Templates endpoint ─────────────────────────────────────────────────────────
@router.get("/twilio/templates")
async def get_templates(current_user: UserResponse = Depends(get_current_user_dep)):
    return {"templates": TEMPLATES}


# ── Send SMS ───────────────────────────────────────────────────────────────────
class SendSmsBody(BaseModel):
    lead_id: str
    to: str                      # E.164 phone number
    body: str                    # pre-rendered message body
    template_id: Optional[str] = None


@router.post("/twilio/send-sms")
async def send_sms(body: SendSmsBody, current_user: UserResponse = Depends(get_current_user_dep)):
    config = await _get_config()
    if not config or not config.get("sms_enabled"):
        raise HTTPException(status_code=400, detail="SMS is not enabled. Enable it in Integrations settings.")
    if not config.get("account_sid") or not config.get("auth_token"):
        raise HTTPException(status_code=400, detail="Twilio credentials not configured.")
    if not config.get("sms_from"):
        raise HTTPException(status_code=400, detail="SMS from number not configured.")
    try:
        client = _make_client(config)
        msg = client.messages.create(from_=config["sms_from"], to=body.to, body=body.body)
        await _log_message(body.lead_id, "sms", body.body, body.to, msg.sid, current_user.user_id)
        return {"sid": msg.sid, "status": msg.status}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Twilio send failed: {exc}")


# ── Send WhatsApp ──────────────────────────────────────────────────────────────
class SendWhatsAppBody(BaseModel):
    lead_id: str
    to: str                      # E.164 phone number (auto-prefixed)
    body: str
    template_id: Optional[str] = None


@router.post("/twilio/send-whatsapp")
async def send_whatsapp(body: SendWhatsAppBody, current_user: UserResponse = Depends(get_current_user_dep)):
    config = await _get_config()
    if not config or not config.get("whatsapp_enabled"):
        raise HTTPException(status_code=400, detail="WhatsApp is not enabled. Enable it in Integrations settings.")
    if not config.get("account_sid") or not config.get("auth_token"):
        raise HTTPException(status_code=400, detail="Twilio credentials not configured.")
    try:
        client = _make_client(config)
        to_wa = f"whatsapp:{body.to}" if not body.to.startswith("whatsapp:") else body.to
        from_wa = config.get("whatsapp_from", "whatsapp:+14155238886")
        msg = client.messages.create(from_=from_wa, to=to_wa, body=body.body)
        await _log_message(body.lead_id, "whatsapp", body.body, body.to, msg.sid, current_user.user_id)
        return {"sid": msg.sid, "status": msg.status}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Twilio send failed: {exc}")


# ── Message history ────────────────────────────────────────────────────────────
@router.get("/twilio/history")
async def message_history(
    lead_id: Optional[str] = None,
    current_user: UserResponse = Depends(get_current_user_dep),
):
    """Return SMS/WhatsApp activities for a lead or all recent messages."""
    query: dict = {"type": {"$in": ["sms", "whatsapp"]}}
    if lead_id:
        query["lead_id"] = lead_id
    if current_user.role == "agent":
        query["created_by"] = current_user.user_id
    col = db.get_activities_collection()
    cursor = col.find(query, {"_id": 0}).sort("created_at", -1).limit(100)
    items = [doc async for doc in cursor]
    return {"items": items, "total": len(items)}


# ═══════════════════════════════════════════════════════════════════════════════
# EMAIL INTEGRATION (SendGrid / Resend)
# ═══════════════════════════════════════════════════════════════════════════════

async def _get_email_config() -> Optional[dict]:
    doc = await db.get_twilio_config_collection().find_one({"key": _EMAIL_KEY})
    if doc:
        doc.pop("_id", None)
    return doc


def _text_to_html(text: str) -> str:
    """Wrap plain-text body in a minimal HTML email shell."""
    paragraphs = [p.strip() for p in text.strip().split("\n\n") if p.strip()]
    parts = [
        '<div style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;font-size:14px;'
        'line-height:1.7;color:#333;max-width:600px;margin:0 auto;">'
    ]
    for p in paragraphs:
        parts.append(f'<p style="margin:0 0 16px;">{p.replace(chr(10), "<br>")}</p>')
    parts.append("</div>")
    return "".join(parts)


# ── Email Config endpoints ─────────────────────────────────────────────────────
@router.get("/email/config")
async def get_email_config(current_user: UserResponse = Depends(get_current_user_dep)):
    doc = await _get_email_config()
    if not doc:
        return {"configured": False, "enabled": False, "provider": "resend",
                "from_email": "", "from_name": "PropNex CRM"}
    resp = {k: v for k, v in doc.items() if k not in ("api_key", "key")}
    resp["configured"] = bool(doc.get("api_key"))
    if current_user.role == "admin":
        resp["api_key_set"] = bool(doc.get("api_key"))
    return resp


class EmailConfigBody(BaseModel):
    provider: str = "resend"
    api_key: str = ""        # blank = keep existing
    from_email: str = ""
    from_name: str = "PropNex CRM"
    enabled: bool = False


@router.post("/email/config")
async def save_email_config(body: EmailConfigBody, current_user: UserResponse = Depends(require_admin)):
    col = db.get_twilio_config_collection()
    existing = await _get_email_config()
    api_key = body.api_key.strip() if body.api_key.strip() else (existing or {}).get("api_key", "")
    await col.update_one(
        {"key": _EMAIL_KEY},
        {"$set": {
            "key": _EMAIL_KEY,
            "provider": body.provider,
            "api_key": api_key,
            "from_email": body.from_email.strip(),
            "from_name": body.from_name.strip() or "PropNex CRM",
            "enabled": body.enabled,
            "updated_at": datetime.now(timezone.utc),
        }},
        upsert=True,
    )
    return {"message": "Email configuration saved"}


class EmailTestBody(BaseModel):
    provider: Optional[str] = None
    api_key: Optional[str] = None


@router.post("/email/test")
async def test_email_connection(body: EmailTestBody = EmailTestBody(), current_user: UserResponse = Depends(require_admin)):
    # Use request body key if provided, otherwise fall back to saved config
    config = await _get_email_config() or {}
    api_key = body.api_key.strip() if body.api_key and body.api_key.strip() else config.get("api_key", "")
    provider = body.provider or config.get("provider", "resend")

    if not api_key:
        raise HTTPException(status_code=400, detail="Email API key not configured")
    try:
        if provider == "resend":
            import resend as _resend
            _resend.api_key = api_key
            domains = await asyncio.to_thread(_resend.Domains.list)
            count = len(domains.data) if hasattr(domains, "data") else 0
            return {"status": "ok", "provider": "Resend", "message": f"Connected — {count} domain(s)"}
        else:
            import sendgrid as _sg
            sg = _sg.SendGridAPIClient(api_key)
            resp = await asyncio.to_thread(lambda: sg.client.user.profile.get())
            if resp.status_code == 200:
                data = json.loads(resp.body)
                return {"status": "ok", "provider": "SendGrid", "message": f"Connected — {data.get('email', 'account verified')}"}
            raise Exception(f"HTTP {resp.status_code}")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Connection failed: {exc}")


@router.get("/email/templates")
async def get_email_templates(current_user: UserResponse = Depends(get_current_user_dep)):
    return {"templates": EMAIL_TEMPLATES}


# ── Send Email ─────────────────────────────────────────────────────────────────
class SendEmailBody(BaseModel):
    lead_id: str
    to: str               # recipient email
    subject: str
    body: str             # plain text; auto-wrapped in HTML
    template_id: Optional[str] = None


@router.post("/email/send")
async def send_email(body: SendEmailBody, current_user: UserResponse = Depends(get_current_user_dep)):
    config = await _get_email_config()
    if not config or not config.get("enabled"):
        raise HTTPException(status_code=400, detail="Email is not enabled. Configure it in Integrations settings.")
    if not config.get("api_key"):
        raise HTTPException(status_code=400, detail="Email API key not configured.")
    if not config.get("from_email"):
        raise HTTPException(status_code=400, detail="From email address not configured.")

    html_body = _text_to_html(body.body)
    provider = config.get("provider", "resend")
    from_addr = config["from_email"]
    from_name = config.get("from_name", "PropNex CRM")

    try:
        if provider == "resend":
            import resend as _resend
            _resend.api_key = config["api_key"]
            params: dict = {
                "from": f"{from_name} <{from_addr}>",
                "to": [body.to],
                "subject": body.subject,
                "html": html_body,
            }
            result = await asyncio.to_thread(_resend.Emails.send, params)
            email_id = result.get("id", "") if isinstance(result, dict) else getattr(result, "id", "")
        else:
            import sendgrid as _sg
            from sendgrid.helpers.mail import Mail
            message = Mail(
                from_email=(from_addr, from_name),
                to_emails=body.to,
                subject=body.subject,
                html_content=html_body,
            )
            sg = _sg.SendGridAPIClient(config["api_key"])
            resp = await asyncio.to_thread(sg.send, message)
            email_id = resp.headers.get("X-Message-Id", "")

        # Log as activity
        await db.get_activities_collection().insert_one({
            "activity_id": str(uuid.uuid4()),
            "lead_id": body.lead_id,
            "type": "email",
            "description": f"[Email] {body.subject}",
            "metadata": {"to": body.to, "subject": body.subject, "email_id": email_id, "channel": "email"},
            "created_by": current_user.user_id,
            "created_at": datetime.now(timezone.utc),
        })
        return {"status": "sent", "email_id": email_id}

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Email send failed: {exc}")
