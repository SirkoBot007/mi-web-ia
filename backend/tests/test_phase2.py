"""Phase 2 backend tests: AI routes, public lead capture, dashboard role-specific stats."""
import pytest
import requests
import os

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")

ADMIN_CREDS = {"email": "admin@propnex.com", "password": "admin123"}
AGENT_CREDS = {"email": "agent1@propnex.com", "password": "admin123"}
MANAGER_CREDS = {"email": "manager@propnex.com", "password": "admin123"}


def get_token(creds):
    r = requests.post(f"{BASE_URL}/api/auth/login", json=creds, allow_redirects=True)
    if r.status_code == 200:
        return r.json().get("access_token") or r.json().get("token")
    return None


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def make_session(token=None):
    """Create a requests session that preserves auth headers through redirects."""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    if token:
        session.headers.update({"Authorization": f"Bearer {token}"})

    # Keep auth headers on redirects to same domain/different hostname
    class AuthRedirect(requests.adapters.HTTPAdapter):
        def send(self, request, **kwargs):
            kwargs.setdefault("allow_redirects", True)
            return super().send(request, **kwargs)

    # Patch rebuild_auth to not strip Authorization on redirect
    session.rebuild_auth = lambda prepared, response: None
    return session


# ── AI Config ───────────────────────────────────────────────────────────────

class TestAIConfig:
    """AI model config endpoint tests"""

    def test_get_ai_config_returns_6_models(self):
        token = get_token(ADMIN_CREDS)
        assert token, "Admin login failed"
        s = make_session(token)
        r = s.get(f"{BASE_URL}/api/ai/config")
        assert r.status_code == 200
        data = r.json()
        assert "available_models" in data
        models = data["available_models"]
        assert len(models) == 6, f"Expected 6 models, got {len(models)}: {[m['id'] for m in models]}"

    def test_ai_config_model_ids(self):
        token = get_token(ADMIN_CREDS)
        assert token
        s = make_session(token)
        r = s.get(f"{BASE_URL}/api/ai/config")
        assert r.status_code == 200
        ids = {m["id"] for m in r.json()["available_models"]}
        expected = {"gpt-5.2", "gpt-4o", "claude-sonnet-4-5", "claude-sonnet-4", "gemini-3-flash", "gemini-2.5-flash"}
        assert ids == expected, f"Model IDs mismatch: {ids}"

    def test_set_ai_config_admin(self):
        token = get_token(ADMIN_CREDS)
        assert token
        s = make_session(token)
        r = s.post(f"{BASE_URL}/api/ai/config", json={"model_id": "gpt-4o"})
        assert r.status_code == 200
        data = r.json()
        assert data.get("model_id") == "gpt-4o"

    def test_set_ai_config_invalid_model(self):
        token = get_token(ADMIN_CREDS)
        assert token
        s = make_session(token)
        r = s.post(f"{BASE_URL}/api/ai/config", json={"model_id": "invalid-model"})
        assert r.status_code == 400

    def test_set_ai_config_requires_admin(self):
        token = get_token(AGENT_CREDS)
        assert token
        s = make_session(token)
        r = s.post(f"{BASE_URL}/api/ai/config", json={"model_id": "gpt-4o"})
        assert r.status_code in [401, 403]


# ── Lead Scoring ─────────────────────────────────────────────────────────────

class TestLeadScoring:
    """Lead scoring endpoint tests"""

    def _get_first_lead_id(self, token):
        s = make_session(token)
        r = s.get(f"{BASE_URL}/api/leads")
        if r.status_code == 200:
            leads = r.json().get("items") or r.json().get("leads", [])
            if leads:
                return leads[0]["lead_id"]
        return None

    def test_score_lead_returns_grade(self):
        token = get_token(ADMIN_CREDS)
        assert token
        lead_id = self._get_first_lead_id(token)
        if not lead_id:
            pytest.skip("No leads available to test scoring")
        s = make_session(token)
        r = s.post(f"{BASE_URL}/api/ai/score/{lead_id}")
        assert r.status_code == 200
        data = r.json()
        assert "grade" in data, f"Missing 'grade' field in response: {data}"
        assert data["grade"] in ["A", "B", "C", "D"], f"Invalid grade: {data['grade']}"
        assert "score" in data
        assert isinstance(data["score"], int)
        assert 0 <= data["score"] <= 100

    def test_score_lead_returns_next_action(self):
        token = get_token(ADMIN_CREDS)
        assert token
        lead_id = self._get_first_lead_id(token)
        if not lead_id:
            pytest.skip("No leads available")
        s = make_session(token)
        r = s.post(f"{BASE_URL}/api/ai/score/{lead_id}")
        assert r.status_code == 200
        data = r.json()
        assert "next_action" in data
        assert "summary" in data

    def test_score_nonexistent_lead(self):
        token = get_token(ADMIN_CREDS)
        assert token
        s = make_session(token)
        r = s.post(f"{BASE_URL}/api/ai/score/nonexistent-lead-id")
        assert r.status_code == 404


# ── Property Description ──────────────────────────────────────────────────────

class TestPropertyDescription:
    """Property description generation tests"""

    def _get_first_property_id(self, token):
        s = make_session(token)
        r = s.get(f"{BASE_URL}/api/properties")
        if r.status_code == 200:
            props = r.json().get("items") or r.json().get("properties", [])
            if props:
                return props[0]["property_id"]
        return None

    def test_generate_description(self):
        token = get_token(ADMIN_CREDS)
        assert token
        prop_id = self._get_first_property_id(token)
        if not prop_id:
            pytest.skip("No properties available")
        s = make_session(token)
        r = s.post(f"{BASE_URL}/api/ai/property-description/{prop_id}")
        assert r.status_code == 200
        data = r.json()
        assert "description" in data
        assert len(data["description"]) > 10


# ── Public Lead Capture ───────────────────────────────────────────────────────

class TestPublicLeadCapture:
    """Public lead capture endpoint tests — no auth required"""

    def test_capture_lead_basic(self):
        r = requests.post(f"{BASE_URL}/api/public/lead-capture", json={
            "name": "TEST_PublicCapture User",
            "email": "test_capture@example.com",
        })
        assert r.status_code == 201
        data = r.json()
        assert "lead_id" in data
        assert "message" in data

    def test_capture_lead_full_fields(self):
        r = requests.post(f"{BASE_URL}/api/public/lead-capture", json={
            "name": "TEST_Full Capture",
            "email": "test_full@example.com",
            "phone": "+1 555 1234",
            "interest": "apartment",
            "budget_min": 200000,
            "budget_max": 500000,
            "timeline": "3-6 months",
            "notes": "Looking for 2-bed apartment",
        })
        assert r.status_code == 201
        data = r.json()
        assert "lead_id" in data

    def test_captured_lead_appears_in_leads(self):
        # Submit public form
        r = requests.post(f"{BASE_URL}/api/public/lead-capture", json={
            "name": "TEST_VerifyCapture",
            "email": "test_verify@example.com",
        })
        assert r.status_code == 201
        lead_id = r.json()["lead_id"]

        # Verify in admin leads
        token = get_token(ADMIN_CREDS)
        assert token
        s = make_session(token)
        r2 = s.get(f"{BASE_URL}/api/leads", params={"limit": 100})
        assert r2.status_code == 200
        items = r2.json().get("items") or r2.json().get("leads", [])
        lead_ids = [l["lead_id"] for l in items]
        assert lead_id in lead_ids, f"Lead {lead_id} not found in leads list"

    def test_captured_lead_source_is_public_form(self):
        r = requests.post(f"{BASE_URL}/api/public/lead-capture", json={
            "name": "TEST_SourceCheck",
            "email": "test_source@example.com",
        })
        lead_id = r.json()["lead_id"]
        token = get_token(ADMIN_CREDS)
        s = make_session(token)
        r2 = s.get(f"{BASE_URL}/api/leads/{lead_id}")
        assert r2.status_code == 200
        assert r2.json()["source"] == "public_form"

    def test_workspace_settings_auto_assign(self):
        # Enable auto-assign
        r = requests.put(f"{BASE_URL}/api/public/workspace-settings", json={"auto_assign": True})
        assert r.status_code == 200

        # Capture a lead
        r2 = requests.post(f"{BASE_URL}/api/public/lead-capture", json={
            "name": "TEST_AutoAssign",
            "email": "test_autoassign@example.com",
        })
        assert r2.status_code == 201
        lead_id = r2.json()["lead_id"]

        # Check assigned_to is set
        token = get_token(ADMIN_CREDS)
        s = make_session(token)
        r3 = s.get(f"{BASE_URL}/api/leads/{lead_id}")
        assert r3.status_code == 200
        lead = r3.json()
        assert lead.get("assigned_to") is not None, "Expected assigned_to to be set when auto_assign is enabled"

        # Disable auto-assign
        requests.put(f"{BASE_URL}/api/public/workspace-settings", json={"auto_assign": False})

    def test_public_config_endpoint(self):
        r = requests.get(f"{BASE_URL}/api/public/config")
        assert r.status_code == 200
        data = r.json()
        assert "property_types" in data
        assert "timelines" in data


# ── Dashboard Role-Specific Stats ─────────────────────────────────────────────

class TestDashboardStats:
    """Dashboard stats role-specific fields"""

    def test_admin_stats_has_total_leads_and_available_properties(self):
        token = get_token(ADMIN_CREDS)
        assert token
        s = make_session(token)
        r = s.get(f"{BASE_URL}/api/dashboard/stats")
        assert r.status_code == 200
        data = r.json()
        assert "total_leads" in data
        assert "available_properties" in data
        assert "pipeline_value" in data
        assert "overdue_tasks" in data

    def test_agent_stats_has_my_won_leads(self):
        token = get_token(AGENT_CREDS)
        assert token
        s = make_session(token)
        r = s.get(f"{BASE_URL}/api/dashboard/stats")
        assert r.status_code == 200
        data = r.json()
        assert "my_won_leads" in data
        assert "conversion_rate" in data

    def test_manager_stats_has_team_fields(self):
        token = get_token(MANAGER_CREDS)
        assert token
        s = make_session(token)
        r = s.get(f"{BASE_URL}/api/dashboard/stats")
        assert r.status_code == 200
        data = r.json()
        assert "team_member_count" in data
        assert "team_won_leads" in data

    def test_agent_leads_scoped(self):
        """Agent should only see their own leads in total_leads"""
        agent_token = get_token(AGENT_CREDS)
        admin_token = get_token(ADMIN_CREDS)
        assert agent_token and admin_token
        agent_s = make_session(agent_token)
        admin_s = make_session(admin_token)
        agent_stats = agent_s.get(f"{BASE_URL}/api/dashboard/stats").json()
        admin_stats = admin_s.get(f"{BASE_URL}/api/dashboard/stats").json()
        # Agent total leads should be <= admin total leads
        assert agent_stats["total_leads"] <= admin_stats["total_leads"]
