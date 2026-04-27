from __future__ import annotations

import pytest


@pytest.mark.asyncio
async def test_forgot_password_existing_user(client):
    """Forgot password returns 200 and logs token for existing user."""
    await client.post(
        "/api/auth/signup",
        json={"email": "reset@example.com", "password": "Secret123", "name": "Reset User"},
    )
    resp = await client.post(
        "/api/auth/forgot-password",
        json={"email": "reset@example.com"},
    )
    assert resp.status_code == 200
    assert "reset link" in resp.json()["message"].lower()


@pytest.mark.asyncio
async def test_forgot_password_nonexistent_email(client):
    """Forgot password returns 200 even for unknown email (no leak)."""
    resp = await client.post(
        "/api/auth/forgot-password",
        json={"email": "nobody@example.com"},
    )
    assert resp.status_code == 200
    assert "reset link" in resp.json()["message"].lower()


@pytest.mark.asyncio
async def test_reset_password_success(client):
    """Full flow: signup → forgot → reset → login with new password."""
    # Sign up
    await client.post(
        "/api/auth/signup",
        json={"email": "full@example.com", "password": "OldPass123", "name": "Full"},
    )

    # Request reset
    await client.post(
        "/api/auth/forgot-password",
        json={"email": "full@example.com"},
    )

    # Retrieve the token from the DAL (since we can't read logs in tests)
    import backend.database as db
    col = db.get_password_resets_collection()
    docs = await col.find().to_list(length=10)
    assert len(docs) == 1
    token = docs[0]["token"]

    # Reset password
    resp = await client.post(
        "/api/auth/reset-password",
        json={"token": token, "password": "NewPass456"},
    )
    assert resp.status_code == 200
    assert "reset" in resp.json()["message"].lower()

    # Login with new password
    resp = await client.post(
        "/api/auth/login",
        json={"email": "full@example.com", "password": "NewPass456"},
    )
    assert resp.status_code == 200

    # Old password should fail
    resp = await client.post(
        "/api/auth/login",
        json={"email": "full@example.com", "password": "OldPass123"},
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_reset_password_invalid_token(client):
    """Reset with bad token returns 400."""
    resp = await client.post(
        "/api/auth/reset-password",
        json={"token": "bogus-token", "password": "NewPass456"},
    )
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_reset_password_token_consumed(client):
    """Token can only be used once."""
    await client.post(
        "/api/auth/signup",
        json={"email": "once@example.com", "password": "OldPass123", "name": "Once"},
    )
    await client.post(
        "/api/auth/forgot-password",
        json={"email": "once@example.com"},
    )

    import backend.database as db
    col = db.get_password_resets_collection()
    docs = await col.find().to_list(length=10)
    token = docs[0]["token"]

    # First reset succeeds
    resp = await client.post(
        "/api/auth/reset-password",
        json={"token": token, "password": "NewPass456"},
    )
    assert resp.status_code == 200

    # Second reset with same token fails
    resp = await client.post(
        "/api/auth/reset-password",
        json={"token": token, "password": "AnotherPass789"},
    )
    assert resp.status_code == 400
