import pytest


@pytest.mark.asyncio
async def test_submit_contact(client):
    resp = await client.post(
        "/api/leads/contact",
        json={
            "name": "John Doe",
            "email": "john@example.com",
            "phone": "+1234567890",
            "inquiry_type": "general",
            "message": "I want to know more about your resort.",
        },
    )
    assert resp.status_code == 200
    assert resp.json()["message"] == "Contact inquiry submitted"


@pytest.mark.asyncio
async def test_submit_contact_invalid(client):
    resp = await client.post(
        "/api/leads/contact",
        json={"name": "", "email": "bad", "phone": "", "inquiry_type": "", "message": ""},
    )
    assert resp.status_code == 422



@pytest.mark.asyncio
async def test_submit_contact_camelcase(client):
    resp = await client.post(
        "/api/leads/contact",
        json={
            "name": "Test",
            "email": "test@example.com",
            "phone": "1234567890",
            "inquiryType": "general",
            "message": "Test message with camelCase",
        },
    )
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_subscribe_newsletter(client):
    resp = await client.post(
        "/api/leads/newsletter",
        json={"email": "sub@example.com"},
    )
    assert resp.status_code == 200
    assert resp.json()["message"] == "Subscribed to newsletter"


@pytest.mark.asyncio
async def test_subscribe_newsletter_duplicate(client):
    await client.post("/api/leads/newsletter", json={"email": "dup@example.com"})
    resp = await client.post("/api/leads/newsletter", json={"email": "dup@example.com"})
    assert resp.status_code == 409
