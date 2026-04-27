"""Pydantic response DTOs returned by API endpoints."""
from typing import List, Optional

from pydantic import BaseModel


class UserResponse(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    auth_type: str
    role: str = "agent"
    roles: List[str] = []
    phone: Optional[str] = None
    is_active: bool = True


class MessageResponse(BaseModel):
    message: str


class PaginatedResponse(BaseModel):
    items: list
    total: int
    page: int
    limit: int
    pages: int


class StatsResponse(BaseModel):
    total_leads: int = 0
    total_properties: int = 0
    total_deals: int = 0
    total_users: int = 0
    total_tasks: int = 0
    leads_7d: int = 0
    properties_7d: int = 0
    users_7d: int = 0
