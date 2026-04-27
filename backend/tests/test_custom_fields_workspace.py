"""Tests for custom fields and workspace config APIs - Phase 7"""
import pytest
import requests
import os

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")

ADMIN_CREDS = {"email": "admin@propnex.com", "password": "admin123"}


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{BASE_URL}/api/auth/login", json=ADMIN_CREDS)
    assert r.status_code == 200, f"Login failed: {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# ── Custom Fields ──────────────────────────────────────────────────────────────

class TestCustomFields:
    """Custom fields CRUD tests"""

    created_field_id = None

    def test_list_custom_fields(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/custom-fields", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        assert "fields" in data
        assert isinstance(data["fields"], list)
        print(f"[PASS] list custom fields: {len(data['fields'])} fields")

    def test_list_custom_fields_by_entity(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/custom-fields?entity=lead", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        for f in data["fields"]:
            assert f["entity_type"] == "lead"
        print(f"[PASS] list lead custom fields: {len(data['fields'])} fields")

    def test_create_lead_text_field(self, auth_headers):
        payload = {
            "entity_type": "lead",
            "label": "Test Budget Range",
            "type": "text",
            "required": False,
            "placeholder": "Enter budget range",
            "options": []
        }
        r = requests.post(f"{BASE_URL}/api/custom-fields", json=payload, headers=auth_headers)
        assert r.status_code == 200, f"Create failed: {r.text}"
        data = r.json()
        assert data["label"] == "Test Budget Range"
        assert data["key"] == "test_budget_range"
        assert data["type"] == "text"
        assert "field_id" in data
        TestCustomFields.created_field_id = data["field_id"]
        print(f"[PASS] created text field: {data['field_id']}")

    def test_create_property_dropdown_field(self, auth_headers):
        payload = {
            "entity_type": "property",
            "label": "TEST_View Type",
            "type": "dropdown",
            "required": False,
            "options": ["Sea View", "City View", "Garden View"]
        }
        r = requests.post(f"{BASE_URL}/api/custom-fields", json=payload, headers=auth_headers)
        assert r.status_code == 200, f"Create failed: {r.text}"
        data = r.json()
        assert data["type"] == "dropdown"
        assert "Sea View" in data["options"]
        # Clean up
        fid = data["field_id"]
        requests.delete(f"{BASE_URL}/api/custom-fields/{fid}", headers=auth_headers)
        print("[PASS] created property dropdown field, cleaned up")

    def test_create_field_invalid_type(self, auth_headers):
        payload = {"entity_type": "lead", "label": "Bad Type", "type": "invalid_type"}
        r = requests.post(f"{BASE_URL}/api/custom-fields", json=payload, headers=auth_headers)
        assert r.status_code == 400
        print("[PASS] invalid type rejected")

    def test_update_field(self, auth_headers):
        fid = TestCustomFields.created_field_id
        if not fid:
            pytest.skip("No field created")
        r = requests.put(f"{BASE_URL}/api/custom-fields/{fid}", json={"placeholder": "Updated placeholder"}, headers=auth_headers)
        assert r.status_code == 200
        print("[PASS] update field")

    def test_delete_field(self, auth_headers):
        fid = TestCustomFields.created_field_id
        if not fid:
            pytest.skip("No field created")
        r = requests.delete(f"{BASE_URL}/api/custom-fields/{fid}", headers=auth_headers)
        assert r.status_code == 200
        # Verify gone
        r2 = requests.delete(f"{BASE_URL}/api/custom-fields/{fid}", headers=auth_headers)
        assert r2.status_code == 404
        print("[PASS] delete field")


# ── Workspace Config ───────────────────────────────────────────────────────────

class TestWorkspaceConfig:
    """Workspace configuration API tests"""

    def test_get_pipeline_stages(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/workspace/config/pipeline_stages", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        assert data["key"] == "pipeline_stages"
        assert isinstance(data["value"], list)
        assert len(data["value"]) > 0
        print(f"[PASS] get pipeline stages: {len(data['value'])} stages")

    def test_get_lead_sources(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/workspace/config/lead_sources", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data["value"], list)
        print(f"[PASS] get lead sources: {len(data['value'])} sources")

    def test_save_pipeline_stages(self, auth_headers):
        stages = [
            {"name": "Inquiry", "color": "#6366f1"},
            {"name": "TEST_New Stage", "color": "#ef4444"},
            {"name": "Closed Won", "color": "#22c55e"},
        ]
        r = requests.put(f"{BASE_URL}/api/workspace/config/pipeline_stages", json={"value": stages}, headers=auth_headers)
        assert r.status_code == 200
        # Verify persisted
        r2 = requests.get(f"{BASE_URL}/api/workspace/config/pipeline_stages", headers=auth_headers)
        saved = r2.json()["value"]
        names = [s["name"] for s in saved]
        assert "TEST_New Stage" in names
        # Restore
        original_stages = [
            {"name": "Inquiry", "color": "#6366f1"}, {"name": "Viewing", "color": "#f59e0b"},
            {"name": "Offer", "color": "#3b82f6"}, {"name": "Negotiation", "color": "#8b5cf6"},
            {"name": "Contract", "color": "#10b981"}, {"name": "Closed Won", "color": "#22c55e"},
            {"name": "Closed Lost", "color": "#ef4444"},
        ]
        requests.put(f"{BASE_URL}/api/workspace/config/pipeline_stages", json={"value": original_stages}, headers=auth_headers)
        print("[PASS] save and verify pipeline stages")

    def test_save_lead_sources(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/workspace/config/lead_sources", headers=auth_headers)
        current = r.json()["value"]
        new_sources = current + ["TEST_New Source"]
        r2 = requests.put(f"{BASE_URL}/api/workspace/config/lead_sources", json={"value": new_sources}, headers=auth_headers)
        assert r2.status_code == 200
        # Verify
        r3 = requests.get(f"{BASE_URL}/api/workspace/config/lead_sources", headers=auth_headers)
        assert "TEST_New Source" in r3.json()["value"]
        # Restore
        requests.put(f"{BASE_URL}/api/workspace/config/lead_sources", json={"value": current}, headers=auth_headers)
        print("[PASS] save and verify lead sources")

    def test_save_currency_config(self, auth_headers):
        r = requests.put(f"{BASE_URL}/api/workspace/config/currency", json={"value": "EUR"}, headers=auth_headers)
        assert r.status_code == 200
        r2 = requests.get(f"{BASE_URL}/api/workspace/config/currency", headers=auth_headers)
        assert r2.json()["value"] == "EUR"
        # Restore
        requests.put(f"{BASE_URL}/api/workspace/config/currency", json={"value": "USD"}, headers=auth_headers)
        print("[PASS] currency config saved and verified")
