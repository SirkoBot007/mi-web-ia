"""Lead submission service: stores contact forms, inquiries, and newsletter signups."""
from __future__ import annotations

from typing import Optional

from backend.core.errors import ConflictError
from backend.dal import leads as dal_leads


async def submit_contact(
    name: str,
    email: str,
    phone: str,
    inquiry_type: str,
    message: str,
) -> None:
    """Submit a contact inquiry."""
    await dal_leads.create_contact(
        name=name,
        email=email,
        phone=phone,
        inquiry_type=inquiry_type,
        message=message,
    )



async def submit_inquiry(
    name: str,
    email: str,
    phone: str,
    inquiry_type: str,
    message: str,
    fields: Optional[dict] = None,
) -> None:
    """Submit a generic inquiry."""
    await dal_leads.create_inquiry(
        name=name,
        email=email,
        phone=phone,
        inquiry_type=inquiry_type,
        message=message,
        fields=fields,
    )


async def subscribe_newsletter(email: str) -> None:
    """Subscribe to the newsletter.

    Raises ValueError if already subscribed.
    """
    existing = await dal_leads.get_newsletter_by_email(email)
    if existing:
        raise ConflictError("Email already subscribed")
    await dal_leads.create_newsletter(email)
