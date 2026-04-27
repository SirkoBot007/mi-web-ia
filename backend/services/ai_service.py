"""AI service — lead scoring, property matching, property description generation."""
from __future__ import annotations

import json
import logging

from emergentintegrations.llm.chat import LlmChat, UserMessage

from backend.config import settings

logger = logging.getLogger(__name__)

# ── Model registry ────────────────────────────────────────────────────────────
AVAILABLE_MODELS = [
    {"id": "gpt-5.2", "label": "GPT-5.2 (OpenAI)", "provider": "openai", "model": "gpt-5.2"},
    {"id": "gpt-4o", "label": "GPT-4o (OpenAI)", "provider": "openai", "model": "gpt-4o"},
    {"id": "claude-sonnet-4-5", "label": "Claude Sonnet 4.5 (Anthropic)", "provider": "anthropic", "model": "claude-sonnet-4-5-20250929"},
    {"id": "claude-sonnet-4", "label": "Claude Sonnet 4 (Anthropic)", "provider": "anthropic", "model": "claude-4-sonnet-20250514"},
    {"id": "gemini-3-flash", "label": "Gemini 3 Flash (Google)", "provider": "gemini", "model": "gemini-3-flash-preview"},
    {"id": "gemini-2.5-flash", "label": "Gemini 2.5 Flash (Google)", "provider": "gemini", "model": "gemini-2.5-flash"},
]
DEFAULT_PROVIDER = "openai"
DEFAULT_MODEL = "gpt-5.2"

# ── System prompts ─────────────────────────────────────────────────────────────
LEAD_SCORING_SYSTEM = """You are a real estate CRM AI assistant that scores and grades leads.
Given lead data, output a JSON object with:
- score: integer 0-100 (100 = hottest lead)
- grade: "A" (80-100), "B" (60-79), "C" (40-59), or "D" (0-39)
- summary: one sentence characterizing this lead's potential
- reasoning: brief explanation (max 2 sentences)
- next_action: recommended next action (call/email/visit/schedule_viewing/send_brochure)

Scoring factors: budget range, preferences specificity, contact info completeness, source quality, timeline urgency.
Respond ONLY with valid JSON. No markdown, no extra text."""

PROPERTY_MATCH_SYSTEM = """You are a real estate CRM AI that matches properties to leads.
Given a lead's preferences and a list of properties, return the top 3 matching property IDs.
Output JSON: {"matches": [{"property_id": "...", "match_score": 0-100, "reason": "one sentence"}]}
Respond ONLY with valid JSON. No markdown, no extra text."""

PROPERTY_DESCRIPTION_SYSTEM = """You are a professional real estate copywriter. 
Given property details, write a compelling 2-3 paragraph listing description that:
- Opens with an attention-grabbing first sentence
- Highlights key features (bedrooms, bathrooms, location, unique selling points)
- Uses aspirational, buyer-focused language
- Ends with a call to action
Keep it under 200 words. Respond with the description text only, no JSON."""


def _make_chat(provider: str, model: str, system: str, session_id: str) -> LlmChat:
    return LlmChat(
        api_key=settings.EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system,
    ).with_model(provider, model)


async def score_lead(lead_data: dict, provider: str = DEFAULT_PROVIDER, model: str = DEFAULT_MODEL) -> dict:
    """Score a lead 0-100, grade A-D, return summary + next action."""
    if not settings.EMERGENT_LLM_KEY:
        return {"score": 50, "grade": "C", "summary": "AI scoring not configured.", "reasoning": "", "next_action": "call"}
    try:
        chat = _make_chat(provider, model, LEAD_SCORING_SYSTEM, f"score-{lead_data.get('lead_id', 'unknown')}")
        prompt = f"""Lead data:
Name: {lead_data.get('name')}
Email: {lead_data.get('email', 'not provided')}
Phone: {lead_data.get('phone', 'not provided')}
Source: {lead_data.get('source')}
Status: {lead_data.get('status')}
Budget: ${lead_data.get('budget_min', 0):,.0f} - ${lead_data.get('budget_max', 0):,.0f}
Preferred type: {lead_data.get('preferred_type', 'any')}
Preferred location: {lead_data.get('preferred_location', 'any')}
Preferred bedrooms: {lead_data.get('preferred_bedrooms', 'any')}
Timeline: {lead_data.get('timeline', 'not specified')}
Notes: {lead_data.get('notes', 'none')}"""
        response = await chat.send_message(UserMessage(text=prompt))
        result = json.loads(response)
        score = max(0, min(100, int(result.get("score", 50))))
        grade = result.get("grade") or ("A" if score >= 80 else "B" if score >= 60 else "C" if score >= 40 else "D")
        return {
            "score": score,
            "grade": grade,
            "summary": result.get("summary", ""),
            "reasoning": result.get("reasoning", ""),
            "next_action": result.get("next_action", "call"),
        }
    except Exception as exc:
        logger.warning("Lead scoring failed: %s", exc)
        return {"score": 50, "grade": "C", "summary": "Scoring unavailable.", "reasoning": "", "next_action": "call"}


async def match_properties(lead_data: dict, properties: list[dict], provider: str = DEFAULT_PROVIDER, model: str = DEFAULT_MODEL) -> list[dict]:
    """Match top properties to a lead using AI."""
    if not settings.EMERGENT_LLM_KEY or not properties:
        return []
    try:
        chat = _make_chat(provider, model, PROPERTY_MATCH_SYSTEM, f"match-{lead_data.get('lead_id', 'unknown')}")
        props_summary = "\n".join([
            f"- ID:{p['property_id']} {p.get('type','')} {p.get('city','')} "
            f"${p.get('price',0):,.0f} {p.get('bedrooms',0)}bed/{p.get('bathrooms',0)}bath "
            f"status:{p.get('status','')}"
            for p in properties[:20]
        ])
        prompt = f"""Lead preferences:
Budget: ${lead_data.get('budget_min', 0):,.0f} - ${lead_data.get('budget_max', 0):,.0f}
Type: {lead_data.get('preferred_type', 'any')}
Location: {lead_data.get('preferred_location', 'any')}
Bedrooms: {lead_data.get('preferred_bedrooms', 'any')}

Available properties:
{props_summary}

Return top 3 matching property IDs."""
        response = await chat.send_message(UserMessage(text=prompt))
        result = json.loads(response)
        return result.get("matches", [])
    except Exception as exc:
        logger.warning("Property matching failed: %s", exc)
        return []


async def generate_property_description(prop: dict, provider: str = DEFAULT_PROVIDER, model: str = DEFAULT_MODEL) -> str:
    """Generate a compelling listing description for a property."""
    if not settings.EMERGENT_LLM_KEY:
        return "AI description generation not configured."
    try:
        chat = _make_chat(provider, model, PROPERTY_DESCRIPTION_SYSTEM, f"desc-{prop.get('property_id', 'unknown')}")
        prompt = f"""Property details:
Title: {prop.get('title', 'Luxury Property')}
Type: {prop.get('type', 'house')}
Address: {prop.get('address', '')}, {prop.get('city', '')}
Price: ${prop.get('price', 0):,.0f}
Bedrooms: {prop.get('bedrooms', 0)}
Bathrooms: {prop.get('bathrooms', 0)}
Area: {prop.get('area_sqft', 0):,} sq ft
Status: {prop.get('status', 'available')}
Features: {', '.join(prop.get('features', [])) or 'Modern finishes, open floor plan'}
Current description: {prop.get('description', 'N/A')}

Write a compelling listing description."""
        return await chat.send_message(UserMessage(text=prompt))
    except Exception as exc:
        logger.warning("Description generation failed: %s", exc)
        return "Unable to generate description. Please try again."
