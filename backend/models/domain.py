"""Pure dataclass domain objects — no persistence or framework dependencies.

These are the canonical representations used in service/DAL boundaries.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Optional


@dataclass
class User:
    user_id: str
    email: str
    name: str
    picture: Optional[str]
    auth_type: str
    created_at: datetime
    roles: list = None

    def __post_init__(self):
        if self.roles is None:
            self.roles = ["user"]


@dataclass
class Contact:
    id: str
    name: str
    email: str
    phone: str
    inquiry_type: str
    message: str
    created_at: datetime



@dataclass
class Inquiry:
    id: str
    name: str
    email: str
    phone: str
    inquiry_type: str
    message: str
    fields: dict
    created_at: datetime


@dataclass
class Newsletter:
    id: str
    email: str
    subscribed_at: datetime


@dataclass
class BlogPost:
    id: str
    title: str
    slug: str
    body: str
    summary: str
    featured_image: str
    tags: list
    published: bool
    author_id: str
    author_name: str
    created_at: datetime
    updated_at: datetime
