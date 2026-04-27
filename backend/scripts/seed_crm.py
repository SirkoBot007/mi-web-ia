"""Seed PropNex CRM with realistic demo data."""
from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timedelta, timezone

from motor.motor_asyncio import AsyncIOMotorClient
from passlib.hash import bcrypt

MONGO_URL = "mongodb://localhost:27017"
DB_NAME = "propnex_crm"


def now() -> datetime:
    return datetime.now(timezone.utc)


def days_ago(n: int) -> datetime:
    return now() - timedelta(days=n)


def days_from_now(n: int) -> datetime:
    return now() + timedelta(days=n)


PASSWORD_HASH = bcrypt.hash("admin123")

PROPERTY_IMAGES = [
    "https://images.unsplash.com/photo-1706808849803-f61304e024ab?w=800&q=80",
    "https://images.unsplash.com/photo-1706808849777-96e0d7be3bb7?w=800&q=80",
    "https://images.unsplash.com/photo-1706808849827-7366c098b317?w=800&q=80",
    "https://images.pexels.com/photos/7031405/pexels-photo-7031405.jpeg?w=800",
]


async def seed():
    client = AsyncIOMotorClient(MONGO_URL)
    db = client[DB_NAME]

    # ── Clear collections ──────────────────────────────────────────────────────
    for col in ["users", "properties", "leads", "deals", "tasks", "activities"]:
        await db[col].delete_many({})
    print("Cleared all collections.")

    # ── Users ──────────────────────────────────────────────────────────────────
    admin_id = str(uuid.uuid4())
    manager_id = str(uuid.uuid4())
    agent1_id = str(uuid.uuid4())
    agent2_id = str(uuid.uuid4())
    agent3_id = str(uuid.uuid4())

    users = [
        {
            "user_id": admin_id, "email": "admin@propnex.com", "name": "Sarah Chen",
            "password_hash": PASSWORD_HASH, "auth_type": "email", "role": "admin",
            "roles": ["admin"], "phone": "+1-555-0001",
            "picture": "https://images.unsplash.com/photo-1581065178047-8ee15951ede6?w=150&q=80",
            "is_active": True, "created_at": days_ago(90),
        },
        {
            "user_id": manager_id, "email": "manager@propnex.com", "name": "James Wilson",
            "password_hash": PASSWORD_HASH, "auth_type": "email", "role": "manager",
            "roles": ["manager"], "phone": "+1-555-0002",
            "picture": "https://images.unsplash.com/photo-1762522927402-f390672558d8?w=150&q=80",
            "is_active": True, "created_at": days_ago(80),
        },
        {
            "user_id": agent1_id, "email": "agent1@propnex.com", "name": "Emily Rodriguez",
            "password_hash": PASSWORD_HASH, "auth_type": "email", "role": "agent",
            "roles": ["agent"], "phone": "+1-555-0101",
            "picture": "https://images.unsplash.com/photo-1629507208649-70919ca33793?w=150&q=80",
            "is_active": True, "created_at": days_ago(60),
        },
        {
            "user_id": agent2_id, "email": "agent2@propnex.com", "name": "Michael Park",
            "password_hash": PASSWORD_HASH, "auth_type": "email", "role": "agent",
            "roles": ["agent"], "phone": "+1-555-0102",
            "picture": None,
            "is_active": True, "created_at": days_ago(60),
        },
        {
            "user_id": agent3_id, "email": "agent3@propnex.com", "name": "Lisa Thompson",
            "password_hash": PASSWORD_HASH, "auth_type": "email", "role": "agent",
            "roles": ["agent"], "phone": "+1-555-0103",
            "picture": None,
            "is_active": True, "created_at": days_ago(45),
        },
    ]
    await db.users.insert_many(users)
    print(f"Seeded {len(users)} users.")

    # ── Properties ─────────────────────────────────────────────────────────────
    prop_ids = [str(uuid.uuid4()) for _ in range(8)]
    properties = [
        {
            "property_id": prop_ids[0], "title": "Luxury Family Home - Oak Avenue",
            "type": "house", "status": "available", "price": 1_250_000,
            "address": "42 Oak Avenue", "city": "San Francisco", "bedrooms": 4, "bathrooms": 3,
            "area_sqft": 3200, "description": "Stunning modern family home with a spacious open floor plan, chef's kitchen, and landscaped garden.",
            "images": [PROPERTY_IMAGES[0]], "agent_id": agent1_id, "created_at": days_ago(30), "updated_at": days_ago(2),
        },
        {
            "property_id": prop_ids[1], "title": "Downtown Luxury Condo",
            "type": "condo", "status": "available", "price": 875_000,
            "address": "1200 Market Street, Unit 15B", "city": "San Francisco", "bedrooms": 2, "bathrooms": 2,
            "area_sqft": 1450, "description": "High-floor luxury condo with panoramic city views, premium finishes, and concierge services.",
            "images": [PROPERTY_IMAGES[1]], "agent_id": agent1_id, "created_at": days_ago(25), "updated_at": days_ago(1),
        },
        {
            "property_id": prop_ids[2], "title": "Modern Craftsman - Palo Alto",
            "type": "house", "status": "under_offer", "price": 2_100_000,
            "address": "78 University Avenue", "city": "Palo Alto", "bedrooms": 5, "bathrooms": 4,
            "area_sqft": 4100, "description": "Exquisite craftsman-style home in the heart of Palo Alto, walking distance to Stanford.",
            "images": [PROPERTY_IMAGES[2]], "agent_id": agent2_id, "created_at": days_ago(20), "updated_at": days_ago(3),
        },
        {
            "property_id": prop_ids[3], "title": "Waterfront Apartment - Marina District",
            "type": "apartment", "status": "available", "price": 650_000,
            "address": "300 Marina Blvd, Apt 8C", "city": "San Francisco", "bedrooms": 1, "bathrooms": 1,
            "area_sqft": 850, "description": "Charming waterfront apartment with stunning bay views and private balcony.",
            "images": [PROPERTY_IMAGES[3]], "agent_id": agent2_id, "created_at": days_ago(15), "updated_at": days_ago(1),
        },
        {
            "property_id": prop_ids[4], "title": "Commercial Office Space - SOMA",
            "type": "commercial", "status": "available", "price": 3_500_000,
            "address": "455 Howard Street", "city": "San Francisco", "bedrooms": None, "bathrooms": 4,
            "area_sqft": 8500, "description": "Premier Class-A office space in the heart of SOMA, fully fitted with modern amenities.",
            "images": [PROPERTY_IMAGES[0]], "agent_id": agent3_id, "created_at": days_ago(10), "updated_at": days_ago(2),
        },
        {
            "property_id": prop_ids[5], "title": "Cozy Starter Home - Sunset District",
            "type": "house", "status": "sold", "price": 920_000,
            "address": "1515 28th Avenue", "city": "San Francisco", "bedrooms": 3, "bathrooms": 2,
            "area_sqft": 1680, "description": "Beautifully renovated home in the Sunset District, perfect for first-time buyers.",
            "images": [PROPERTY_IMAGES[1]], "agent_id": agent3_id, "created_at": days_ago(45), "updated_at": days_ago(5),
        },
        {
            "property_id": prop_ids[6], "title": "Investment Land - South Bay",
            "type": "land", "status": "available", "price": 750_000,
            "address": "2200 Industrial Drive", "city": "San Jose", "bedrooms": None, "bathrooms": None,
            "area_sqft": 15000, "description": "Prime development land with all utilities in place, excellent investment opportunity.",
            "images": [PROPERTY_IMAGES[2]], "agent_id": agent1_id, "created_at": days_ago(8), "updated_at": days_ago(1),
        },
        {
            "property_id": prop_ids[7], "title": "Modern Penthouse - Pacific Heights",
            "type": "condo", "status": "available", "price": 4_200_000,
            "address": "2800 Broadway, Penthouse A", "city": "San Francisco", "bedrooms": 4, "bathrooms": 3,
            "area_sqft": 5200, "description": "Iconic penthouse with 360-degree views, private rooftop terrace, and 3-car garage.",
            "images": [PROPERTY_IMAGES[3]], "agent_id": agent2_id, "created_at": days_ago(5), "updated_at": now(),
        },
    ]
    await db.properties.insert_many(properties)
    print(f"Seeded {len(properties)} properties.")

    # ── Leads ──────────────────────────────────────────────────────────────────
    lead_ids = [str(uuid.uuid4()) for _ in range(15)]
    leads = [
        {"lead_id": lead_ids[0], "name": "Lead One", "email": "lead01@example.com", "phone": "+1-555-1001", "source": "website", "status": "qualified", "budget_min": 800000, "budget_max": 1200000, "preferred_type": "house", "preferred_location": "San Francisco", "preferred_bedrooms": 4, "assigned_to": agent1_id, "ai_score": 85, "notes": "Relocating, needs to close within 3 months", "created_at": days_ago(20), "updated_at": days_ago(1)},
        {"lead_id": lead_ids[1], "name": "Lead Two", "email": "lead02@example.com", "phone": "+1-555-1002", "source": "referral", "status": "negotiating", "budget_min": 1000000, "budget_max": 2500000, "preferred_type": "house", "preferred_location": "Palo Alto", "preferred_bedrooms": 5, "assigned_to": agent2_id, "ai_score": 92, "notes": "Very motivated buyer, pre-approved for $2.5M", "created_at": days_ago(15), "updated_at": days_ago(2)},
        {"lead_id": lead_ids[2], "name": "Lead Three", "email": "lead03@example.com", "phone": "+1-555-1003", "source": "social", "status": "contacted", "budget_min": 600000, "budget_max": 900000, "preferred_type": "condo", "preferred_location": "San Francisco", "preferred_bedrooms": 2, "assigned_to": agent1_id, "ai_score": 68, "notes": "First-time buyer", "created_at": days_ago(12), "updated_at": days_ago(3)},
        {"lead_id": lead_ids[3], "name": "Lead Four", "email": "lead04@example.com", "phone": "+1-555-1004", "source": "cold_call", "status": "new", "budget_min": 3000000, "budget_max": 5000000, "preferred_type": "commercial", "preferred_location": "San Francisco", "preferred_bedrooms": None, "assigned_to": agent3_id, "ai_score": 78, "notes": "Looking to expand office space", "created_at": days_ago(10), "updated_at": days_ago(10)},
        {"lead_id": lead_ids[4], "name": "Lead Five", "email": "lead05@example.com", "phone": "+1-555-1005", "source": "website", "status": "qualified", "budget_min": 400000, "budget_max": 700000, "preferred_type": "apartment", "preferred_location": "San Francisco", "preferred_bedrooms": 1, "assigned_to": agent2_id, "ai_score": 62, "notes": "Investment property, looking for good rental yield", "created_at": days_ago(8), "updated_at": days_ago(2)},
        {"lead_id": lead_ids[5], "name": "Lead Six", "email": "lead06@example.com", "phone": "+1-555-1006", "source": "public_form", "status": "new", "budget_min": 700000, "budget_max": 1000000, "preferred_type": "house", "preferred_location": "Palo Alto", "preferred_bedrooms": 3, "assigned_to": None, "ai_score": None, "notes": None, "created_at": days_ago(5), "updated_at": days_ago(5)},
        {"lead_id": lead_ids[6], "name": "Lead Seven", "email": "lead07@example.com", "phone": "+1-555-1007", "source": "referral", "status": "won", "budget_min": 800000, "budget_max": 1000000, "preferred_type": "house", "preferred_location": "San Francisco", "preferred_bedrooms": 3, "assigned_to": agent3_id, "ai_score": 95, "notes": "Closed last week", "created_at": days_ago(50), "updated_at": days_ago(5)},
        {"lead_id": lead_ids[7], "name": "Lead Eight", "email": "lead08@example.com", "phone": "+1-555-1008", "source": "website", "status": "contacted", "budget_min": 500000, "budget_max": 750000, "preferred_type": "condo", "preferred_location": "San Jose", "preferred_bedrooms": 2, "assigned_to": agent1_id, "ai_score": 55, "notes": "Downsizing after retirement", "created_at": days_ago(7), "updated_at": days_ago(1)},
        {"lead_id": lead_ids[8], "name": "Lead Nine", "email": "lead09@example.com", "phone": "+1-555-1009", "source": "social", "status": "new", "budget_min": 1500000, "budget_max": 4500000, "preferred_type": "condo", "preferred_location": "San Francisco", "preferred_bedrooms": 4, "assigned_to": agent2_id, "ai_score": 88, "notes": "Flexible on timing", "created_at": days_ago(4), "updated_at": days_ago(4)},
        {"lead_id": lead_ids[9], "name": "Lead Ten", "email": "lead10@example.com", "phone": "+1-555-1010", "source": "csv_import", "status": "lost", "budget_min": 600000, "budget_max": 800000, "preferred_type": "house", "preferred_location": "San Francisco", "preferred_bedrooms": 3, "assigned_to": agent1_id, "ai_score": 42, "notes": "Went with another agency", "created_at": days_ago(25), "updated_at": days_ago(8)},
        {"lead_id": lead_ids[10], "name": "Lead Eleven", "email": "lead11@example.com", "phone": "+1-555-1011", "source": "referral", "status": "qualified", "budget_min": 1800000, "budget_max": 3000000, "preferred_type": "house", "preferred_location": "Palo Alto", "preferred_bedrooms": 5, "assigned_to": agent3_id, "ai_score": 79, "notes": "Corporate relocation", "created_at": days_ago(6), "updated_at": days_ago(1)},
        {"lead_id": lead_ids[11], "name": "Lead Twelve", "email": "lead12@example.com", "phone": "+1-555-1012", "source": "website", "status": "new", "budget_min": 500000, "budget_max": 700000, "preferred_type": "apartment", "preferred_location": "San Francisco", "preferred_bedrooms": 2, "assigned_to": None, "ai_score": None, "notes": None, "created_at": days_ago(2), "updated_at": days_ago(2)},
        {"lead_id": lead_ids[12], "name": "Lead Thirteen", "email": "lead13@example.com", "phone": "+1-555-1013", "source": "cold_call", "status": "contacted", "budget_min": 500000, "budget_max": 1000000, "preferred_type": "land", "preferred_location": "San Jose", "preferred_bedrooms": None, "assigned_to": agent2_id, "ai_score": 71, "notes": "Investor looking for development opportunities", "created_at": days_ago(9), "updated_at": days_ago(2)},
        {"lead_id": lead_ids[13], "name": "Lead Fourteen", "email": "lead14@example.com", "phone": "+1-555-1014", "source": "public_form", "status": "new", "budget_min": 900000, "budget_max": 1400000, "preferred_type": "house", "preferred_location": "San Francisco", "preferred_bedrooms": 4, "assigned_to": None, "ai_score": None, "notes": "Submitted form, needs callback", "created_at": days_ago(1), "updated_at": days_ago(1)},
        {"lead_id": lead_ids[14], "name": "Lead Fifteen", "email": "lead15@example.com", "phone": "+1-555-1015", "source": "social", "status": "negotiating", "budget_min": 3500000, "budget_max": 4500000, "preferred_type": "condo", "preferred_location": "San Francisco", "preferred_bedrooms": 4, "assigned_to": agent1_id, "ai_score": 90, "notes": "Interested in penthouse unit", "created_at": days_ago(3), "updated_at": now()},
    ]
    await db.leads.insert_many(leads)
    print(f"Seeded {len(leads)} leads.")

    # ── Deals ──────────────────────────────────────────────────────────────────
    deal_ids = [str(uuid.uuid4()) for _ in range(12)]
    deals = [
        {"deal_id": deal_ids[0], "lead_id": lead_ids[1], "property_id": prop_ids[2], "title": "Palo Alto Family Home - Kim", "stage": "negotiation", "value": 2100000, "probability": 75, "notes": "Counter-offer submitted", "agent_id": agent2_id, "created_at": days_ago(10), "updated_at": days_ago(2)},
        {"deal_id": deal_ids[1], "lead_id": lead_ids[14], "property_id": prop_ids[7], "title": "Pacific Heights Penthouse - Mendoza", "stage": "viewing", "value": 4200000, "probability": 60, "notes": "Second viewing scheduled for Friday", "agent_id": agent1_id, "created_at": days_ago(3), "updated_at": now()},
        {"deal_id": deal_ids[2], "lead_id": lead_ids[0], "property_id": prop_ids[0], "title": "Oak Avenue Home - Martinez", "stage": "offer", "value": 1200000, "probability": 80, "notes": "Offer letter submitted at asking price", "agent_id": agent1_id, "created_at": days_ago(7), "updated_at": days_ago(1)},
        {"deal_id": deal_ids[3], "lead_id": lead_ids[4], "property_id": prop_ids[3], "title": "Marina Apt Investment - Wright", "stage": "inquiry", "value": 650000, "probability": 40, "notes": "Initial inquiry, need to qualify", "agent_id": agent2_id, "created_at": days_ago(6), "updated_at": days_ago(6)},
        {"deal_id": deal_ids[4], "lead_id": lead_ids[3], "property_id": prop_ids[4], "title": "SOMA Office - Foster", "stage": "viewing", "value": 3500000, "probability": 55, "notes": "Commercial inspection scheduled", "agent_id": agent3_id, "created_at": days_ago(8), "updated_at": days_ago(3)},
        {"deal_id": deal_ids[5], "lead_id": lead_ids[6], "property_id": prop_ids[5], "title": "Sunset Home - Johnson (CLOSED)", "stage": "closed_won", "value": 920000, "probability": 100, "notes": "Successfully closed! Commission processed.", "agent_id": agent3_id, "created_at": days_ago(50), "updated_at": days_ago(5)},
        {"deal_id": deal_ids[6], "lead_id": lead_ids[9], "property_id": None, "title": "Torres - Lost to Competitor", "stage": "closed_lost", "value": 700000, "probability": 0, "notes": "Client chose another agency", "agent_id": agent1_id, "created_at": days_ago(25), "updated_at": days_ago(8)},
        {"deal_id": deal_ids[7], "lead_id": lead_ids[10], "property_id": prop_ids[2], "title": "Palo Alto Craftsman - Mitchell", "stage": "inquiry", "value": 2100000, "probability": 45, "notes": "Reviewing MLS listings", "agent_id": agent3_id, "created_at": days_ago(5), "updated_at": days_ago(1)},
        {"deal_id": deal_ids[8], "lead_id": lead_ids[8], "property_id": prop_ids[7], "title": "Penthouse - Chang", "stage": "contract", "value": 4200000, "probability": 90, "notes": "Contracts exchanged, awaiting final approval", "agent_id": agent2_id, "created_at": days_ago(4), "updated_at": now()},
        {"deal_id": deal_ids[9], "lead_id": lead_ids[7], "property_id": prop_ids[1], "title": "Downtown Condo - Lee", "stage": "viewing", "value": 875000, "probability": 50, "notes": "Property tour next Tuesday", "agent_id": agent1_id, "created_at": days_ago(5), "updated_at": days_ago(2)},
        {"deal_id": deal_ids[10], "lead_id": lead_ids[12], "property_id": prop_ids[6], "title": "South Bay Land - Harris", "stage": "offer", "value": 750000, "probability": 65, "notes": "Development proposal under review", "agent_id": agent2_id, "created_at": days_ago(6), "updated_at": days_ago(1)},
        {"deal_id": deal_ids[11], "lead_id": lead_ids[2], "property_id": prop_ids[1], "title": "Market St Condo - Chen", "stage": "inquiry", "value": 875000, "probability": 35, "notes": "First-time buyer still comparing options", "agent_id": agent1_id, "created_at": days_ago(10), "updated_at": days_ago(4)},
    ]
    await db.deals.insert_many(deals)
    print(f"Seeded {len(deals)} deals.")

    # ── Tasks ──────────────────────────────────────────────────────────────────
    task_ids = [str(uuid.uuid4()) for _ in range(10)]
    tasks = [
        {"task_id": task_ids[0], "title": "Call Jennifer Kim re: counter-offer", "description": "Discuss the $2.1M counter-offer details and timeline", "type": "call", "due_date": days_from_now(1), "status": "pending", "lead_id": lead_ids[1], "property_id": prop_ids[2], "assigned_to": agent2_id, "created_by": manager_id, "created_at": days_ago(2), "updated_at": days_ago(2)},
        {"task_id": task_ids[1], "title": "Schedule viewing for Carlos Mendoza", "description": "Confirm penthouse viewing on Friday 2pm", "type": "visit", "due_date": days_from_now(2), "status": "pending", "lead_id": lead_ids[14], "property_id": prop_ids[7], "assigned_to": agent1_id, "created_by": agent1_id, "created_at": days_ago(1), "updated_at": days_ago(1)},
        {"task_id": task_ids[2], "title": "Follow up on Oak Avenue offer", "description": "Check with seller's agent on offer status", "type": "follow_up", "due_date": days_ago(1), "status": "pending", "lead_id": lead_ids[0], "property_id": prop_ids[0], "assigned_to": agent1_id, "created_by": agent1_id, "created_at": days_ago(3), "updated_at": days_ago(3)},
        {"task_id": task_ids[3], "title": "Send contract docs to Chang", "description": "Email final contract package and review checklist", "type": "email", "due_date": days_from_now(0), "status": "pending", "lead_id": lead_ids[8], "property_id": prop_ids[7], "assigned_to": agent2_id, "created_by": manager_id, "created_at": days_ago(1), "updated_at": days_ago(1)},
        {"task_id": task_ids[4], "title": "SOMA office inspection preparation", "description": "Coordinate commercial property inspection with contractor", "type": "visit", "due_date": days_from_now(3), "status": "pending", "lead_id": lead_ids[3], "property_id": prop_ids[4], "assigned_to": agent3_id, "created_by": agent3_id, "created_at": days_ago(2), "updated_at": days_ago(2)},
        {"task_id": task_ids[5], "title": "Call unassigned leads", "description": "Follow up on Sofia Reyes and Nancy White new leads", "type": "call", "due_date": days_ago(2), "status": "pending", "lead_id": None, "property_id": None, "assigned_to": manager_id, "created_by": admin_id, "created_at": days_ago(4), "updated_at": days_ago(4)},
        {"task_id": task_ids[6], "title": "Prepare CMA for Mitchell", "description": "Comparative market analysis for Palo Alto properties", "type": "follow_up", "due_date": days_from_now(4), "status": "pending", "lead_id": lead_ids[10], "property_id": None, "assigned_to": agent3_id, "created_by": manager_id, "created_at": days_ago(1), "updated_at": days_ago(1)},
        {"task_id": task_ids[7], "title": "Update CRM with Lee viewing feedback", "description": "Log feedback from Patricia Lee condo tour", "type": "follow_up", "due_date": days_ago(1), "status": "completed", "lead_id": lead_ids[7], "property_id": prop_ids[1], "assigned_to": agent1_id, "created_by": agent1_id, "created_at": days_ago(3), "updated_at": days_ago(1)},
        {"task_id": task_ids[8], "title": "Monthly team performance review", "description": "Review agent KPIs and pipeline metrics for the month", "type": "meeting", "due_date": days_from_now(7), "status": "pending", "lead_id": None, "property_id": None, "assigned_to": manager_id, "created_by": admin_id, "created_at": days_ago(1), "updated_at": days_ago(1)},
        {"task_id": task_ids[9], "title": "Send welcome email to new leads", "description": "Auto-welcome to Alice Morrison and other new form submissions", "type": "email", "due_date": days_ago(1), "status": "pending", "lead_id": lead_ids[13], "property_id": None, "assigned_to": manager_id, "created_by": admin_id, "created_at": days_ago(1), "updated_at": days_ago(1)},
    ]
    await db.tasks.insert_many(tasks)
    print(f"Seeded {len(tasks)} tasks.")

    # ── Activities ─────────────────────────────────────────────────────────────
    act_ids = [str(uuid.uuid4()) for _ in range(31)]
    activities = []
    act_data = [
        (lead_ids[1], "call", "Initial qualifying call with Jennifer Kim. Pre-approved for $2.5M. Very motivated buyer.", agent2_id, days_ago(14)),
        (lead_ids[1], "email", "Sent property portfolio with 5 Palo Alto listings matching her criteria.", agent2_id, days_ago(12)),
        (lead_ids[1], "meeting", "Property tour: Viewed 3 homes in Palo Alto. Kim loved University Ave Craftsman.", agent2_id, days_ago(10)),
        (lead_ids[1], "note", "Kim submitted offer of $2.05M. Seller countered at $2.1M. Negotiations ongoing.", agent2_id, days_ago(8)),
        (lead_ids[1], "call", "Follow-up call re: counter-offer terms. Kim willing to meet at $2.08M.", agent2_id, days_ago(5)),
        (lead_ids[0], "call", "First contact with Robert Martinez. Confirmed budget and timeline.", agent1_id, days_ago(19)),
        (lead_ids[0], "email", "Sent 4 property options in SF matching $800K-$1.2M budget.", agent1_id, days_ago(17)),
        (lead_ids[0], "meeting", "Toured Oak Avenue property. Martinez very interested, wants to make offer.", agent1_id, days_ago(12)),
        (lead_ids[0], "note", "Offer submitted at $1.2M (asking price). Awaiting seller response.", agent1_id, days_ago(7)),
        (lead_ids[14], "call", "Initial contact - Carlos Mendoza inquired about Pacific Heights penthouse.", agent1_id, days_ago(3)),
        (lead_ids[14], "email", "Sent penthouse brochure and virtual tour link.", agent1_id, days_ago(2)),
        (lead_ids[14], "meeting", "In-person tour of penthouse. Mendoza extremely impressed. Second viewing requested.", agent1_id, days_ago(1)),
        (lead_ids[2], "call", "Spoke with David Chen. First-time buyer, needs guidance.", agent1_id, days_ago(11)),
        (lead_ids[2], "email", "Sent first-time buyer guide and downtown condo options.", agent1_id, days_ago(9)),
        (lead_ids[2], "call", "Follow-up: Chen is still comparing with other agents.", agent1_id, days_ago(6)),
        (lead_ids[8], "call", "Kevin Chang - startup founder, looking for investment property.", agent2_id, days_ago(4)),
        (lead_ids[8], "meeting", "Viewed Pacific Heights penthouse. Chang wants to move to contract.", agent2_id, days_ago(3)),
        (lead_ids[8], "note", "Contract exchanged at $4.1M. Awaiting final bank approval.", agent2_id, days_ago(1)),
        (lead_ids[3], "call", "Amanda Foster - commercial space inquiry for expanding tech office.", agent3_id, days_ago(9)),
        (lead_ids[3], "meeting", "Site visit to SOMA office space. Foster interested, wants inspection report.", agent3_id, days_ago(7)),
        (lead_ids[4], "email", "Thomas Wright - investment property inquiry. Discussed rental yields.", agent2_id, days_ago(7)),
        (lead_ids[4], "call", "Discussed Marina District apartment as rental investment opportunity.", agent2_id, days_ago(5)),
        (lead_ids[6], "call", "Congratulations call to Marcus Johnson on successful purchase!", agent3_id, days_ago(5)),
        (lead_ids[6], "note", "Transaction closed. Commission of $27,600 processed. Referral program discussed.", agent3_id, days_ago(5)),
        (lead_ids[7], "email", "Patricia Lee - sent downtown condo options for downsizing.", agent1_id, days_ago(6)),
        (lead_ids[7], "meeting", "Property tour of Market Street condo. Lee liked it but wants to compare more.", agent1_id, days_ago(4)),
        (lead_ids[10], "call", "Brian Mitchell - corporate relocation. Company covering all costs up to $3M.", agent3_id, days_ago(5)),
        (lead_ids[12], "call", "George Harris - developer looking for land in South Bay.", agent2_id, days_ago(8)),
        (lead_ids[12], "meeting", "Site visit to Industrial Drive land parcel. Harris likes location.", agent2_id, days_ago(6)),
        (lead_ids[13], "note", "New lead from public form - Alice Morrison. Needs callback ASAP.", manager_id, days_ago(1)),
        (lead_ids[11], "note", "New lead from website - Nancy White. Assigned to queue for follow-up.", manager_id, days_ago(2)),
    ]
    for i, (lid, atype, desc, by, cat) in enumerate(act_data):
        activities.append({
            "activity_id": act_ids[i],
            "lead_id": lid,
            "type": atype,
            "description": desc,
            "created_by": by,
            "created_at": cat,
        })
    await db.activities.insert_many(activities)
    print(f"Seeded {len(activities)} activities.")

    print("\nSeed complete!")
    print("Credentials:")
    print("  Admin:   admin@propnex.com   / admin123")
    print("  Manager: manager@propnex.com / admin123")
    print("  Agent1:  agent1@propnex.com  / admin123")
    print("  Agent2:  agent2@propnex.com  / admin123")
    print("  Agent3:  agent3@propnex.com  / admin123")
    client.close()


if __name__ == "__main__":
    asyncio.run(seed())
