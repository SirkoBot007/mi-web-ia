import pytest

from backend.tests.conftest import bearer_header


@pytest.mark.asyncio
async def test_signup_success(client):
    resp = await client.post(
        "/api/auth/signup",
        json={"email": "test@example.com", "password": "Secret123", "name": "Test User"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "test@example.com"


@pytest.mark.asyncio
async def test_signup_duplicate(client):
    await client.post(
        "/api/auth/signup",
        json={"email": "dup@example.com", "password": "Secret123", "name": "Dup"},
    )
    resp = await client.post(
        "/api/auth/signup",
        json={"email": "dup@example.com", "password": "Secret123", "name": "Dup"},
    )
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_login_success(client):
    await client.post(
        "/api/auth/signup",
        json={"email": "login@example.com", "password": "Secret123", "name": "Login"},
    )
    resp = await client.post(
        "/api/auth/login",
        json={"email": "login@example.com", "password": "Secret123"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_login_wrong_password(client):
    await client.post(
        "/api/auth/signup",
        json={"email": "wrong@example.com", "password": "Secret123", "name": "Wrong"},
    )
    resp = await client.post(
        "/api/auth/login",
        json={"email": "wrong@example.com", "password": "badpass"},
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_me_authenticated(client):
    signup_resp = await client.post(
        "/api/auth/signup",
        json={"email": "me@example.com", "password": "Secret123", "name": "Me User"},
    )
    token = signup_resp.json()["access_token"]
    resp = await client.get("/api/auth/me", headers=bearer_header(token))
    assert resp.status_code == 200
    assert resp.json()["email"] == "me@example.com"


@pytest.mark.asyncio
async def test_me_unauthenticated(client):
    resp = await client.get("/api/auth/me")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_logout(client):
    resp = await client.post("/api/auth/logout")
    assert resp.status_code == 200
    assert resp.json()["message"] == "Logged out"
