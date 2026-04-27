import pytest

from backend.dal import users as dal_users
from backend.tests.conftest import bearer_header, login_and_get_token


async def _admin_token(client) -> str:
    """Create a user, promote to admin, login and return Bearer token."""
    await client.post(
        "/api/auth/signup",
        json={
            "email": "admin@example.com",
            "password": "Adminpass123",
            "name": "Admin",
        },
    )
    user = await dal_users.get_user_by_email("admin@example.com")
    if user:
        await dal_users.update_user_role(user["user_id"], "admin")
    # Re-login to get a token with admin role
    return await login_and_get_token(client, "admin@example.com", "Adminpass123")


@pytest.mark.asyncio
async def test_stats_unauthorized(client):
    resp = await client.get("/api/admin/stats")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_stats_non_admin(client):
    resp = await client.post(
        "/api/auth/signup",
        json={"email": "notadmin@example.com", "password": "Pass1234", "name": "User"},
    )
    token = resp.json()["access_token"]
    resp = await client.get(
        "/api/admin/stats", headers=bearer_header(token)
    )
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_stats_admin(client):
    token = await _admin_token(client)
    resp = await client.get("/api/admin/stats", headers=bearer_header(token))
    assert resp.status_code == 200
    data = resp.json()
    assert "total_contacts" in data
    assert "total_newsletters" in data
    assert "total_users" in data


@pytest.mark.asyncio
async def test_admin_contacts(client):
    token = await _admin_token(client)

    await client.post(
        "/api/leads/contact",
        json={
            "name": "Lead",
            "email": "lead@example.com",
            "phone": "+1",
            "inquiry_type": "general",
            "message": "Hello",
        },
    )

    resp = await client.get("/api/admin/contacts", headers=bearer_header(token))
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] >= 1
    assert len(data["items"]) >= 1



@pytest.mark.asyncio
async def test_admin_newsletters(client):
    token = await _admin_token(client)
    resp = await client.get("/api/admin/newsletters", headers=bearer_header(token))
    assert resp.status_code == 200
    assert "items" in resp.json()


@pytest.mark.asyncio
async def test_admin_users(client):
    token = await _admin_token(client)
    resp = await client.get("/api/admin/users", headers=bearer_header(token))
    assert resp.status_code == 200
    assert "items" in resp.json()


@pytest.mark.asyncio
async def test_health(client):
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"
