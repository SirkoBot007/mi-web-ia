"""TypedDict shapes mirroring MongoDB document structure for type-safe DAL code."""
from __future__ import annotations

from datetime import datetime
from typing import Optional, TypedDict


class UserDocument(TypedDict):
    user_id: str
    email: str
    name: str
    password_hash: Optional[str]
    picture: Optional[str]
    auth_type: str
    role: str
    roles: list
    created_at: datetime


class BlogPostDocument(TypedDict):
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
