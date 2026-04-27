"""Tests for Twilio SMS & WhatsApp integration endpoints."""
import pytest
import requests

BASE_URL = "http://localhost:8001"

ADMIN_CREDS = {"email": "admin@propnex.com", "password": "admin123"}
AGENT_CREDS = {"email": "agent1@propnex.com", "password": "admin123"}


def get_token(creds):
    r = requests.post(f"{BASE_URL}/api/auth/login", json=creds)
    assert r.status_code == 200, f"Login failed: {r.text}"
    return r.json().get("access_token") or r.json().get("token")


@pytest.fixture(scope="module")
def admin_headers():
    token = get_token(ADMIN_CREDS)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def agent_headers():
    token = get_token(AGENT_CREDS)
    return {"Authorization": f"Bearer {token}"}


# Test 1: GET config returns default unconfigured state or existing state
def test_get_twilio_config_admin(admin_headers):
    r = requests.get(f"{BASE_URL}/api/integrations/twilio/config", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert "sms_enabled" in data
    assert "whatsapp_enabled" in data
    print(f"Config: {data}")


# Test 2: Agent can GET config (read allowed)
def test_get_twilio_config_agent(agent_headers):
    r = requests.get(f"{BASE_URL}/api/integrations/twilio/config", headers=agent_headers)
    assert r.status_code == 200
    data = r.json()
    assert "sms_enabled" in data
    print(f"Agent can read config: {data}")


# Test 3: GET templates returns 5 templates (3 SMS, 2 WhatsApp)
def test_get_templates_admin(admin_headers):
    r = requests.get(f"{BASE_URL}/api/integrations/twilio/templates", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert "templates" in data
    templates = data["templates"]
    assert len(templates["sms"]) == 3
    assert len(templates["whatsapp"]) == 2
    print("Templates: 3 SMS + 2 WhatsApp confirmed")


# Test 4: POST config as admin - should succeed
def test_save_twilio_config_admin(admin_headers):
    payload = {
        "account_sid": "AC_test",
        "auth_token": "test_token",
        "sms_enabled": True,
        "sms_from": "+15551234567",
        "whatsapp_enabled": False,
        "whatsapp_from": "whatsapp:+14155238886"
    }
    r = requests.post(f"{BASE_URL}/api/integrations/twilio/config", json=payload, headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert "message" in data
    print(f"Config saved: {data}")


# Test 5: Agent cannot POST config (403)
def test_save_twilio_config_agent_forbidden(agent_headers):
    payload = {
        "account_sid": "AC_test",
        "auth_token": "test_token",
        "sms_enabled": True,
        "sms_from": "+15551234567",
        "whatsapp_enabled": False,
        "whatsapp_from": "whatsapp:+14155238886"
    }
    r = requests.post(f"{BASE_URL}/api/integrations/twilio/config", json=payload, headers=agent_headers)
    assert r.status_code == 403
    print("Agent correctly blocked from saving config (403)")


# Test 6: POST test connection - should return error (bad creds) but not crash
def test_twilio_test_connection_admin(admin_headers):
    r = requests.post(f"{BASE_URL}/api/integrations/twilio/test", headers=admin_headers)
    # Should return 400 (connection failed) or 200 - not 500
    assert r.status_code in [200, 400, 503]
    print(f"Test connection response: {r.status_code} {r.text[:100]}")


# Test 7: Agent cannot POST test connection (403)
def test_twilio_test_connection_agent_forbidden(agent_headers):
    r = requests.post(f"{BASE_URL}/api/integrations/twilio/test", headers=agent_headers)
    assert r.status_code == 403
    print("Agent correctly blocked from test connection (403)")
