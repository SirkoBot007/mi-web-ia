"""Email Integration Tests - Phase 6"""
import pytest
import requests
import os

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8001").rstrip("/")

ADMIN_CREDS = {"email": "admin@propnex.com", "password": "admin123"}
AGENT_CREDS = {"email": "agent1@propnex.com", "password": "admin123"}


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{BASE_URL}/api/auth/login", json=ADMIN_CREDS)
    assert r.status_code == 200, f"Admin login failed: {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def agent_token():
    r = requests.post(f"{BASE_URL}/api/auth/login", json=AGENT_CREDS)
    assert r.status_code == 200, f"Agent login failed: {r.text}"
    return r.json()["access_token"]


def admin_headers(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def agent_headers(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# 1. GET /api/integrations/email/config
class TestEmailConfig:
    def test_get_email_config_returns_expected_fields(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/integrations/email/config", headers=admin_headers(admin_token))
        assert r.status_code == 200
        data = r.json()
        assert "configured" in data
        assert "enabled" in data
        assert "provider" in data
        assert "from_email" in data
        assert "from_name" in data
        print(f"Email config: configured={data['configured']}, enabled={data['enabled']}, provider={data['provider']}")

    def test_get_email_config_agent_allowed(self, agent_token):
        # GET is accessible by agents too
        r = requests.get(f"{BASE_URL}/api/integrations/email/config", headers=agent_headers(agent_token))
        assert r.status_code == 200

    def test_save_email_config_admin_success(self, admin_token):
        payload = {
            "provider": "resend",
            "api_key": "re_test123",
            "from_email": "test@propnex.com",
            "from_name": "PropNex CRM",
            "enabled": True
        }
        r = requests.post(f"{BASE_URL}/api/integrations/email/config", json=payload, headers=admin_headers(admin_token))
        assert r.status_code == 200
        assert "message" in r.json() or "saved" in r.json().get("message", "").lower()

    def test_save_email_config_agent_gets_403(self, agent_token):
        payload = {"provider": "resend", "api_key": "re_test", "from_email": "x@x.com", "from_name": "X", "enabled": False}
        r = requests.post(f"{BASE_URL}/api/integrations/email/config", json=payload, headers=agent_headers(agent_token))
        assert r.status_code == 403, f"Expected 403 but got {r.status_code}: {r.text}"


# 2. POST /api/integrations/email/test
class TestEmailTest:
    def test_email_test_invalid_key_returns_400_not_500(self, admin_token):
        r = requests.post(f"{BASE_URL}/api/integrations/email/test", headers=admin_headers(admin_token))
        # With fake key, should return 400 (not 500)
        assert r.status_code == 400, f"Expected 400, got {r.status_code}: {r.text}"
        data = r.json()
        assert "detail" in data
        print(f"Test connection error: {data['detail']}")


# 3. GET /api/integrations/email/templates
class TestEmailTemplates:
    def test_get_email_templates_returns_3(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/integrations/email/templates", headers=admin_headers(admin_token))
        assert r.status_code == 200
        data = r.json()
        assert "templates" in data
        templates = data["templates"]
        assert len(templates) == 3, f"Expected 3 templates, got {len(templates)}"

    def test_email_templates_have_required_fields(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/integrations/email/templates", headers=admin_headers(admin_token))
        data = r.json()
        for t in data["templates"]:
            assert "id" in t, f"Missing id in template: {t}"
            assert "name" in t, f"Missing name in template: {t}"
            assert "subject" in t, f"Missing subject in template: {t}"
            assert "body" in t, f"Missing body in template: {t}"
        print(f"Templates: {[t['name'] for t in data['templates']]}")


# 4. POST /api/integrations/email/send
class TestEmailSend:
    def test_send_email_returns_400_if_not_enabled(self, admin_token):
        # First disable email
        requests.post(
            f"{BASE_URL}/api/integrations/email/config",
            json={"provider": "resend", "api_key": "re_test123", "from_email": "test@propnex.com", "from_name": "PropNex CRM", "enabled": False},
            headers=admin_headers(admin_token)
        )
        payload = {"lead_id": "fake_lead", "to": "test@test.com", "subject": "Test", "body": "Hello"}
        r = requests.post(f"{BASE_URL}/api/integrations/email/send", json=payload, headers=admin_headers(admin_token))
        assert r.status_code == 400, f"Expected 400, got {r.status_code}: {r.text}"
        print(f"Send email disabled: {r.json()['detail']}")

    def test_send_email_with_enabled_config_returns_502_fake_key(self, admin_token):
        # Re-enable
        requests.post(
            f"{BASE_URL}/api/integrations/email/config",
            json={"provider": "resend", "api_key": "re_test123", "from_email": "test@propnex.com", "from_name": "PropNex CRM", "enabled": True},
            headers=admin_headers(admin_token)
        )
        payload = {"lead_id": "fake_lead", "to": "test@test.com", "subject": "Test", "body": "Hello"}
        r = requests.post(f"{BASE_URL}/api/integrations/email/send", json=payload, headers=admin_headers(admin_token))
        # With fake key should fail with 502
        assert r.status_code in [400, 502], f"Expected 400 or 502, got {r.status_code}: {r.text}"
        print(f"Send email (fake key) response: {r.status_code} - {r.json().get('detail','')}")

    def test_send_email_missing_fields_returns_422(self, admin_token):
        # Missing subject and body
        r = requests.post(f"{BASE_URL}/api/integrations/email/send", json={"lead_id": "x", "to": "x@x.com"}, headers=admin_headers(admin_token))
        assert r.status_code == 422


# 5. Workflows skips email if not configured
class TestWorkflowsEmail:
    def test_workflows_rules_endpoint_accessible(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/workflows/rules", headers=admin_headers(admin_token))
        assert r.status_code == 200
        print(f"Workflow rules: {r.json()}")
