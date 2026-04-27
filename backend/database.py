"""MongoDB collection accessors for PropNex CRM."""
from __future__ import annotations

from typing import Optional

from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING

from backend.config import settings

_client: Optional[AsyncIOMotorClient] = None


def _get_db():
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(
            settings.MONGO_URL,
            maxPoolSize=20,
            minPoolSize=5,
            maxIdleTimeMS=30000,
            connectTimeoutMS=5000,
            serverSelectionTimeoutMS=5000,
        )
    return _client[settings.DB_NAME]


def get_users_collection():
    return _get_db()["users"]


def get_properties_collection():
    return _get_db()["properties"]


def get_leads_collection():
    return _get_db()["leads"]


def get_deals_collection():
    return _get_db()["deals"]


def get_tasks_collection():
    return _get_db()["tasks"]


def get_twilio_config_collection():
    return _get_db()["twilio_config"]


def get_workspace_config_collection():
    return _get_db()["workspace_config"]


def get_activities_collection():
    return _get_db()["activities"]


def get_workflow_rules_collection():
    return _get_db()["workflow_rules"]


def get_workflow_log_collection():
    return _get_db()["workflow_execution_log"]


def get_custom_fields_collection():
    return _get_db()["custom_fields"]


def get_feed_connectors_collection():
    return _get_db()["feed_connectors"]


def get_feed_sync_log_collection():
    return _get_db()["feed_sync_log"]


def get_password_resets_collection():
    return _get_db()["password_resets"]


def get_newsletter_subscriptions_collection():
    return _get_db()["newsletter_subscriptions"]


async def ensure_indexes() -> None:
    await get_users_collection().create_index("email", unique=True)
    await get_users_collection().create_index("user_id", unique=True)
    await get_properties_collection().create_index("property_id", unique=True)
    await get_properties_collection().create_index([("status", 1), ("type", 1)])
    await get_properties_collection().create_index([("city", 1)])
    await get_properties_collection().create_index([("external_id", 1), ("external_source", 1)])
    await get_leads_collection().create_index("lead_id", unique=True)
    await get_leads_collection().create_index([("assigned_to", 1), ("status", 1)])
    await get_leads_collection().create_index([("created_at", DESCENDING)])
    await get_leads_collection().create_index([("budget_min", 1), ("budget_max", 1)])
    await get_deals_collection().create_index("deal_id", unique=True)
    await get_deals_collection().create_index([("stage", 1)])
    await get_deals_collection().create_index([("agent_id", 1)])
    await get_deals_collection().create_index([("lead_id", 1), ("property_id", 1)], unique=True, sparse=True)
    await get_tasks_collection().create_index("task_id", unique=True)
    await get_tasks_collection().create_index([("assigned_to", 1), ("status", 1)])
    await get_tasks_collection().create_index([("due_date", ASCENDING)])
    await get_activities_collection().create_index("activity_id", unique=True)
    await get_activities_collection().create_index([("lead_id", 1), ("created_at", DESCENDING)])
    await get_workflow_rules_collection().create_index("rule_id", unique=True)
    await get_workflow_log_collection().create_index([("executed_at", DESCENDING)])
    await get_workflow_log_collection().create_index([("lead_id", 1), ("executed_at", DESCENDING)])
    await get_custom_fields_collection().create_index("field_id", unique=True)
    await get_custom_fields_collection().create_index([("entity_type", 1), ("order", 1)])
    await get_feed_connectors_collection().create_index("feed_id", unique=True)
    await get_feed_sync_log_collection().create_index([("feed_id", 1), ("started_at", DESCENDING)])
    # Password resets — TTL auto-cleanup
    await get_password_resets_collection().create_index("token", unique=True)
    await get_password_resets_collection().create_index("expires_at", expireAfterSeconds=0)
    # Newsletter — unique email
    await get_newsletter_subscriptions_collection().create_index("email", unique=True, sparse=True)
    # Workflow log — compound for rate limit queries
    await get_workflow_log_collection().create_index([("lead_id", 1), ("rule_id", 1), ("executed_at", DESCENDING)])
    # Tasks — compound for overdue queries
    await get_tasks_collection().create_index([("lead_id", 1), ("status", 1), ("due_date", ASCENDING)])
