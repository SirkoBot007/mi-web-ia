"""Pydantic models for PropNex CRM domain objects."""
from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator


# ── Property ──────────────────────────────────────────────────────────────────
class Property(BaseModel):
    property_id: str
    title: str
    type: str
    status: str
    price: float
    address: str
    city: str
    bedrooms: Optional[int] = None
    bathrooms: Optional[int] = None
    area_sqft: Optional[float] = None
    description: Optional[str] = None
    images: List[str] = []
    agent_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class PropertyCreate(BaseModel):
    title: str = Field(max_length=300)
    type: str = Field(max_length=50)
    status: str = Field("available", max_length=50)
    price: float = Field(ge=0)
    address: str = Field(max_length=500)
    city: str = Field(max_length=100)
    bedrooms: Optional[int] = Field(None, ge=0, le=50)
    bathrooms: Optional[int] = Field(None, ge=0, le=50)
    area_sqft: Optional[float] = Field(None, ge=0)
    description: Optional[str] = Field(None, max_length=10000)
    images: List[str] = []
    agent_id: Optional[str] = None
    custom_fields: Optional[dict] = None


class PropertyUpdate(BaseModel):
    title: Optional[str] = None
    type: Optional[str] = None
    status: Optional[str] = None
    price: Optional[float] = None
    address: Optional[str] = None
    city: Optional[str] = None
    bedrooms: Optional[int] = None
    bathrooms: Optional[int] = None
    area_sqft: Optional[float] = None
    description: Optional[str] = None
    images: Optional[List[str]] = None
    agent_id: Optional[str] = None
    custom_fields: Optional[dict] = None


# ── Lead ──────────────────────────────────────────────────────────────────────
class Lead(BaseModel):
    lead_id: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    source: str
    status: str
    budget_min: Optional[float] = None
    budget_max: Optional[float] = None
    preferred_type: Optional[str] = None
    preferred_location: Optional[str] = None
    preferred_bedrooms: Optional[int] = None
    assigned_to: Optional[str] = None
    ai_score: Optional[int] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class LeadCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: Optional[str] = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: Optional[str]) -> Optional[str]:
        if not v:
            return None
        import re
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v):
            raise ValueError("Invalid email address")
        return v.lower().strip()
    phone: Optional[str] = Field(None, max_length=30)
    source: str = "website"
    status: str = "new"
    budget_min: Optional[float] = None
    budget_max: Optional[float] = None

    @field_validator("budget_min", "budget_max", mode="before")
    @classmethod
    def parse_budget(cls, v):
        if v is None or v == "":
            return None
        try:
            val = float(v)
        except (ValueError, TypeError):
            raise ValueError("Must be a valid number")
        if val < 0:
            raise ValueError("Budget cannot be negative")
        return val
    preferred_type: Optional[str] = None
    preferred_location: Optional[str] = None
    preferred_bedrooms: Optional[int] = Field(None, ge=0, le=50)
    assigned_to: Optional[str] = None
    notes: Optional[str] = Field(None, max_length=5000)
    custom_fields: Optional[dict] = None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if not v:
            return None
        import re
        cleaned = re.sub(r"[\s\-\(\)]", "", v)
        if not re.match(r"^\+[0-9]{7,15}$", cleaned):
            raise ValueError("Phone must include country code (e.g. +919876543210)")
        return v

    @field_validator("source")
    @classmethod
    def validate_source(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("source cannot be empty")
        if len(v) > 50:
            raise ValueError("source cannot exceed 50 characters")
        return v

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        valid = {"new", "contacted", "qualified", "negotiating", "won", "lost"}
        if v not in valid:
            raise ValueError(f"status must be one of: {', '.join(sorted(valid))}")
        return v

    @field_validator("budget_max")
    @classmethod
    def validate_budget_range(cls, v: Optional[float], info) -> Optional[float]:
        budget_min = info.data.get("budget_min")
        if v is not None and budget_min is not None and v < budget_min:
            raise ValueError("budget_max must be >= budget_min")
        return v


class LeadUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    source: Optional[str] = None
    status: Optional[str] = None
    budget_min: Optional[float] = None
    budget_max: Optional[float] = None
    preferred_type: Optional[str] = None
    preferred_location: Optional[str] = None
    preferred_bedrooms: Optional[int] = None
    assigned_to: Optional[str] = None
    ai_score: Optional[int] = None
    notes: Optional[str] = None
    custom_fields: Optional[dict] = None


class AssignLeadRequest(BaseModel):
    agent_id: str


class BulkAssignRequest(BaseModel):
    lead_ids: List[str]
    agent_id: str


class RoundRobinRequest(BaseModel):
    lead_ids: List[str]
    agent_ids: List[str]


# ── Deal (Pipeline) ───────────────────────────────────────────────────────────
class Deal(BaseModel):
    deal_id: str
    lead_id: str
    property_id: Optional[str] = None
    title: str
    stage: str
    value: Optional[float] = None
    probability: Optional[int] = None
    notes: Optional[str] = None
    agent_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class DealCreate(BaseModel):
    lead_id: str
    property_id: Optional[str] = None
    title: str = Field(max_length=300)
    stage: str = Field("inquiry", max_length=50)
    value: Optional[float] = Field(None, ge=0)
    probability: Optional[int] = Field(None, ge=0, le=100)
    notes: Optional[str] = Field(None, max_length=5000)
    agent_id: Optional[str] = None


class DealUpdate(BaseModel):
    lead_id: Optional[str] = None
    property_id: Optional[str] = None
    title: Optional[str] = None
    stage: Optional[str] = None
    value: Optional[float] = None
    probability: Optional[int] = None
    notes: Optional[str] = None
    agent_id: Optional[str] = None


class DealStageUpdate(BaseModel):
    stage: str


# ── Task ──────────────────────────────────────────────────────────────────────
class Task(BaseModel):
    task_id: str
    title: str
    description: Optional[str] = None
    type: str
    due_date: Optional[datetime] = None
    status: str
    lead_id: Optional[str] = None
    property_id: Optional[str] = None
    assigned_to: str
    created_by: str
    created_at: datetime
    updated_at: datetime


class TaskCreate(BaseModel):
    title: str = Field(max_length=300)
    description: Optional[str] = Field(None, max_length=5000)
    type: str = Field("follow_up", max_length=50)
    due_date: Optional[datetime] = None
    lead_id: Optional[str] = None
    property_id: Optional[str] = None
    assigned_to: str


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    type: Optional[str] = None
    due_date: Optional[datetime] = None
    status: Optional[str] = None
    lead_id: Optional[str] = None
    property_id: Optional[str] = None
    assigned_to: Optional[str] = None


# ── Activity ──────────────────────────────────────────────────────────────────
class Activity(BaseModel):
    activity_id: str
    lead_id: str
    type: str
    description: str
    created_by: str
    created_at: datetime


class ActivityCreate(BaseModel):
    lead_id: str
    type: str = "note"
    description: str


# ── User Management ───────────────────────────────────────────────────────────
class UserCreate(BaseModel):
    email: str
    name: str
    password: str
    role: str = "agent"
    phone: Optional[str] = None


class UserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None
