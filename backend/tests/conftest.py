from __future__ import annotations

import re as re_module
from unittest.mock import AsyncMock, patch

import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from backend.rate_limit import limiter
from backend.server import app

# Disable rate limiting in tests so requests aren't throttled.
limiter.enabled = False


class FakeCollection:
    """In-memory MongoDB collection substitute.

    Mocks at the driver level so that DAL and service code execute for real.
    Only basic query operators are supported -- extend _match() if tests need more.
    """

    def __init__(self):
        self._store: list[dict] = []

    async def insert_one(self, doc):
        self._store.append(doc)
        return AsyncMock(inserted_id="fake_id")

    async def find_one(self, query, projection=None):
        for doc in self._store:
            if all(doc.get(k) == v for k, v in query.items()):
                return doc
        return None

    async def delete_one(self, query):
        for i, doc in enumerate(self._store):
            if all(doc.get(k) == v for k, v in query.items()):
                self._store.pop(i)
                return AsyncMock(deleted_count=1)
        return AsyncMock(deleted_count=0)

    async def count_documents(self, query):
        if not query:
            return len(self._store)
        count = 0
        for doc in self._store:
            if _match(doc, query):
                count += 1
        return count

    def find(self, query=None, projection=None):
        return FakeCursor(self._store, query)

    async def update_one(self, query, update, upsert=False):
        for doc in self._store:
            if all(doc.get(k) == v for k, v in query.items()):
                if "$set" in update:
                    doc.update(update["$set"])
                return AsyncMock(modified_count=1, upserted_id=None)
        if upsert:
            new_doc = dict(query)
            if "$set" in update:
                new_doc.update(update["$set"])
            self._store.append(new_doc)
            return AsyncMock(modified_count=0, upserted_id="fake_id")
        return AsyncMock(modified_count=0, upserted_id=None)

    async def create_index(self, *args, **kwargs):
        pass


class FakeCursor:
    """Chainable cursor supporting sort, skip, limit, and to_list (like Motor's AsyncIOMotorCursor)."""

    def __init__(self, store, query=None):
        if query:
            self._items = [doc for doc in store if _match(doc, query)]
        else:
            self._items = list(store)
        self._skip = 0
        self._limit_val = None

    def sort(self, field, direction):
        return self

    def skip(self, n):
        self._skip = n
        return self

    def limit(self, n):
        self._limit_val = n
        return self

    async def to_list(self, length=None):
        items = self._items[self._skip:]
        if self._limit_val:
            items = items[:self._limit_val]
        return items


def _match(doc: dict, query: dict) -> bool:
    """Basic MongoDB query matcher supporting: equality, $or, $regex (+$options), $gte, $all."""
    for k, v in query.items():
        if k == "$or":
            if not any(_match(doc, cond) for cond in v):
                return False
        elif isinstance(v, dict):
            if "$regex" in v:
                flags = re_module.IGNORECASE if v.get("$options") == "i" else 0
                if not re_module.search(v["$regex"], str(doc.get(k, "")), flags):
                    return False
            elif "$all" in v:
                doc_val = doc.get(k, [])
                if not isinstance(doc_val, list):
                    return False
                if not all(item in doc_val for item in v["$all"]):
                    return False
            elif "$gte" in v:
                if not (doc.get(k) and doc[k] >= v["$gte"]):
                    return False
        else:
            if doc.get(k) != v:
                return False
    return True


async def login_and_get_token(client, email, password) -> str:
    """Helper: login and return the JWT access token."""
    resp = await client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def bearer_header(token: str) -> dict:
    """Build an Authorization: Bearer header dict."""
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def client():
    """Async test client with in-memory fake MongoDB collections."""
    fake_users = FakeCollection()
    fake_properties = FakeCollection()
    fake_leads = FakeCollection()
    fake_deals = FakeCollection()
    fake_tasks = FakeCollection()
    fake_twilio_config = FakeCollection()
    fake_workspace_config = FakeCollection()
    fake_activities = FakeCollection()
    fake_workflow_rules = FakeCollection()
    fake_workflow_log = FakeCollection()
    fake_custom_fields = FakeCollection()
    fake_feed_connectors = FakeCollection()
    fake_feed_sync_log = FakeCollection()
    fake_password_resets = FakeCollection()
    fake_newsletter_subscriptions = FakeCollection()

    with (
        patch("backend.database.get_users_collection", return_value=fake_users),
        patch("backend.database.get_properties_collection", return_value=fake_properties),
        patch("backend.database.get_leads_collection", return_value=fake_leads),
        patch("backend.database.get_deals_collection", return_value=fake_deals),
        patch("backend.database.get_tasks_collection", return_value=fake_tasks),
        patch("backend.database.get_twilio_config_collection", return_value=fake_twilio_config),
        patch("backend.database.get_workspace_config_collection", return_value=fake_workspace_config),
        patch("backend.database.get_activities_collection", return_value=fake_activities),
        patch("backend.database.get_workflow_rules_collection", return_value=fake_workflow_rules),
        patch("backend.database.get_workflow_log_collection", return_value=fake_workflow_log),
        patch("backend.database.get_custom_fields_collection", return_value=fake_custom_fields),
        patch("backend.database.get_feed_connectors_collection", return_value=fake_feed_connectors),
        patch("backend.database.get_feed_sync_log_collection", return_value=fake_feed_sync_log),
        patch("backend.database.get_password_resets_collection", return_value=fake_password_resets),
        patch("backend.database.get_newsletter_subscriptions_collection", return_value=fake_newsletter_subscriptions),
        patch("backend.database.ensure_indexes", new_callable=AsyncMock),
    ):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac
