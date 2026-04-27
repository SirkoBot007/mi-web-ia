"""Tests for role-based access control (RBAC)."""
import pytest

from backend.dal import users as dal_users
from backend.tests.conftest import bearer_header, login_and_get_token


async def _signup_and_get_token(client, email: str, password: str = "Testpass123", name: str = "Test") -> str:
    """Sign up a user and return a JWT access token."""
    resp = await client.post(
        "/api/auth/signup",
        json={"email": email, "password": password, "name": name},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


async def _promote(email: str) -> None:
    """Promote a user to admin via DAL."""
    user = await dal_users.get_user_by_email(email)
    assert user is not None
    await dal_users.update_user_role(user["user_id"], "admin")


@pytest.mark.asyncio
async def test_signup_creates_user_role(client):
    """Signup always creates a user with role='user'."""
    token = await _signup_and_get_token(client, "newuser@example.com")
    resp = await client.get("/api/auth/me", headers=bearer_header(token))
    assert resp.status_code == 200
    data = resp.json()
    assert data["role"] == "user"


@pytest.mark.asyncio
async def test_admin_role_in_me_response(client):
    """After promotion, /me returns role='admin'."""
    await _signup_and_get_token(client, "promoted@example.com")
    await _promote("promoted@example.com")
    # Re-login to get a fresh token with admin role
    token = await login_and_get_token(client, "promoted@example.com", "Testpass123")
    resp = await client.get("/api/auth/me", headers=bearer_header(token))
    assert resp.status_code == 200
    assert resp.json()["role"] == "admin"


@pytest.mark.asyncio
async def test_regular_user_cannot_access_admin(client):
    """A regular user gets 403 on admin endpoints."""
    token = await _signup_and_get_token(client, "regular@example.com")
    resp = await client.get("/api/admin/stats", headers=bearer_header(token))
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_promoted_user_can_access_admin(client):
    """A promoted user can access admin endpoints."""
    await _signup_and_get_token(client, "admin2@example.com")
    await _promote("admin2@example.com")
    token = await login_and_get_token(client, "admin2@example.com", "Testpass123")
    resp = await client.get("/api/admin/stats", headers=bearer_header(token))
    assert resp.status_code == 200
    data = resp.json()
    assert "total_contacts" in data


@pytest.mark.asyncio
async def test_update_user_role_dal(client):
    """DAL update_user_role works correctly."""
    await _signup_and_get_token(client, "daltest@example.com")
    user = await dal_users.get_user_by_email("daltest@example.com")
    assert user is not None
    assert user.get("role") == "user"

    result = await dal_users.update_user_role(user["user_id"], "admin")
    assert result is True

    updated = await dal_users.get_user_by_email("daltest@example.com")
    assert updated["role"] == "admin"
