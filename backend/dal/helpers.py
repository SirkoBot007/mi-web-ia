"""Shared database utilities used across all DAL modules."""
from __future__ import annotations
from datetime import datetime
from typing import Optional


def clean_doc(doc: Optional[dict], serialize_dates: bool = False) -> Optional[dict]:
    """Remove MongoDB's internal _id field and return the document."""
    if doc is None:
        return None
    doc.pop("_id", None)
    if serialize_dates:
        for k, v in doc.items():
            if isinstance(v, datetime):
                doc[k] = v.isoformat()
    return doc


async def get_or_none(collection, id_field: str, id_value: str) -> Optional[dict]:
    """Fetch a document by ID field and return cleaned, or None if not found."""
    doc = await collection.find_one({id_field: id_value})
    return clean_doc(doc)
