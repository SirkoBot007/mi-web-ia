"""Workflow Engine Phase 5 — Backend API tests"""
import pytest
import requests

BASE_URL = "http://localhost:8001"

ADMIN_CREDS = {"email": "admin@propnex.com", "password": "admin123"}
MANAGER_CREDS = {"email": "manager@propnex.com", "password": "admin123"}
AGENT_CREDS = {"email": "agent1@propnex.com", "password": "admin123"}


def get_token(creds):
    r = requests.post(f"{BASE_URL}/api/auth/login", json=creds)
    assert r.status_code == 200, f"Login failed: {r.text}"
    return r.json().get("access_token") or r.json().get("token")


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def admin_token():
    return get_token(ADMIN_CREDS)


@pytest.fixture(scope="module")
def manager_token():
    return get_token(MANAGER_CREDS)


@pytest.fixture(scope="module")
def agent_token():
    return get_token(AGENT_CREDS)


# 1. GET /api/workflows/rules — admin/manager get 200, agent gets 403
class TestListRules:
    def test_admin_can_list_rules(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/workflows/rules", headers=auth_headers(admin_token))
        assert r.status_code == 200
        data = r.json()
        assert "rules" in data
        print(f"PASS: admin list rules — {len(data['rules'])} rules")

    def test_manager_can_list_rules(self, manager_token):
        r = requests.get(f"{BASE_URL}/api/workflows/rules", headers=auth_headers(manager_token))
        assert r.status_code == 200
        print("PASS: manager list rules")

    def test_agent_gets_403_on_rules(self, agent_token):
        r = requests.get(f"{BASE_URL}/api/workflows/rules", headers=auth_headers(agent_token))
        assert r.status_code == 403
        print("PASS: agent blocked from rules")

    def test_builtin_rule_present(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/workflows/rules", headers=auth_headers(admin_token))
        rules = r.json()["rules"]
        builtin = [rule for rule in rules if rule.get("rule_id") == "builtin-overdue-nudge"]
        assert len(builtin) == 1
        assert builtin[0]["name"] == "Overdue Follow-up Nudge"
        print("PASS: builtin rule seeded and visible")


# 2. POST /api/workflows/rules — admin creates, agent blocked
class TestCreateRule:
    created_rule_id = None

    def test_admin_creates_rule(self, admin_token):
        payload = {
            "name": "TEST_Custom Rule",
            "description": "Test rule",
            "config": {"threshold_minutes": 120, "channel": "sms", "template_id": "followup",
                       "template_body": "Hi {lead_name}", "max_per_lead_per_day": 2}
        }
        r = requests.post(f"{BASE_URL}/api/workflows/rules", json=payload, headers=auth_headers(admin_token))
        assert r.status_code == 200
        data = r.json()
        assert "rule_id" in data
        TestCreateRule.created_rule_id = data["rule_id"]
        print(f"PASS: admin created rule {data['rule_id']}")

    def test_agent_blocked_from_creating_rule(self, agent_token):
        payload = {
            "name": "Agent Rule", "description": "",
            "config": {"threshold_minutes": 60, "channel": "sms", "template_id": "followup",
                       "template_body": "Hi", "max_per_lead_per_day": 1}
        }
        r = requests.post(f"{BASE_URL}/api/workflows/rules", json=payload, headers=auth_headers(agent_token))
        assert r.status_code == 403
        print("PASS: agent blocked from creating rule")


# 3. PUT /api/workflows/rules/{rule_id} — toggle active
class TestUpdateRule:
    def test_admin_toggles_builtin_rule_active(self, admin_token):
        r = requests.put(f"{BASE_URL}/api/workflows/rules/builtin-overdue-nudge",
                         json={"active": True}, headers=auth_headers(admin_token))
        assert r.status_code == 200
        print("PASS: admin toggled builtin rule active")

    def test_admin_toggles_rule_inactive(self, admin_token):
        r = requests.put(f"{BASE_URL}/api/workflows/rules/builtin-overdue-nudge",
                         json={"active": False}, headers=auth_headers(admin_token))
        assert r.status_code == 200
        print("PASS: admin toggled rule inactive")

    def test_agent_blocked_from_updating_rule(self, agent_token):
        r = requests.put(f"{BASE_URL}/api/workflows/rules/builtin-overdue-nudge",
                         json={"active": True}, headers=auth_headers(agent_token))
        assert r.status_code == 403
        print("PASS: agent blocked from updating rule")


# 4. DELETE /api/workflows/rules/{rule_id} — custom deleted, builtin returns 400
class TestDeleteRule:
    def test_delete_builtin_returns_400(self, admin_token):
        r = requests.delete(f"{BASE_URL}/api/workflows/rules/builtin-overdue-nudge",
                            headers=auth_headers(admin_token))
        assert r.status_code == 400
        print("PASS: builtin delete blocked 400")

    def test_admin_deletes_custom_rule(self, admin_token):
        rule_id = TestCreateRule.created_rule_id
        if not rule_id:
            pytest.skip("Custom rule not created")
        r = requests.delete(f"{BASE_URL}/api/workflows/rules/{rule_id}", headers=auth_headers(admin_token))
        assert r.status_code == 200
        print(f"PASS: deleted custom rule {rule_id}")

    def test_agent_blocked_from_deleting(self, agent_token):
        r = requests.delete(f"{BASE_URL}/api/workflows/rules/builtin-overdue-nudge",
                            headers=auth_headers(agent_token))
        assert r.status_code == 403
        print("PASS: agent blocked from delete")


# 5. GET /api/workflows/rate-limits
class TestRateLimits:
    def test_get_rate_limits(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/workflows/rate-limits", headers=auth_headers(admin_token))
        assert r.status_code == 200
        data = r.json()
        assert "max_per_lead_per_day" in data
        assert "max_per_lead_per_week" in data
        print(f"PASS: rate limits = {data}")

    def test_rate_limits_defaults(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/workflows/rate-limits", headers=auth_headers(admin_token))
        data = r.json()
        assert data["max_per_lead_per_day"] >= 1
        assert data["max_per_lead_per_week"] >= 1
        print("PASS: rate limits have valid values")

    # 6. PUT /api/workflows/rate-limits
    def test_admin_updates_rate_limits(self, admin_token):
        r = requests.put(f"{BASE_URL}/api/workflows/rate-limits",
                         json={"max_per_lead_per_day": 3, "max_per_lead_per_week": 10},
                         headers=auth_headers(admin_token))
        assert r.status_code == 200
        print("PASS: admin updated rate limits")

    def test_agent_blocked_from_updating_rate_limits(self, agent_token):
        r = requests.put(f"{BASE_URL}/api/workflows/rate-limits",
                         json={"max_per_lead_per_day": 99, "max_per_lead_per_week": 99},
                         headers=auth_headers(agent_token))
        assert r.status_code == 403
        print("PASS: agent blocked from updating rate limits")


# 7. POST /api/workflows/run
class TestRunWorkflow:
    def test_admin_can_run_workflow(self, admin_token):
        r = requests.post(f"{BASE_URL}/api/workflows/run", headers=auth_headers(admin_token))
        assert r.status_code == 200
        data = r.json()
        assert "processed" in data
        assert "sent" in data
        assert "skipped" in data
        assert "errors" in data
        print(f"PASS: run workflow result = {data}")

    def test_manager_can_run_workflow(self, manager_token):
        r = requests.post(f"{BASE_URL}/api/workflows/run", headers=auth_headers(manager_token))
        assert r.status_code == 200
        print("PASS: manager can run workflow")

    def test_agent_blocked_from_running(self, agent_token):
        r = requests.post(f"{BASE_URL}/api/workflows/run", headers=auth_headers(agent_token))
        assert r.status_code == 403
        print("PASS: agent blocked from running workflow")


# 8. GET /api/workflows/log
class TestWorkflowLog:
    def test_admin_gets_log(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/workflows/log", headers=auth_headers(admin_token))
        assert r.status_code == 200
        data = r.json()
        assert "items" in data
        assert "total" in data
        print(f"PASS: log has {data['total']} entries")

    def test_log_entry_structure(self, admin_token):
        r = requests.get(f"{BASE_URL}/api/workflows/log", headers=auth_headers(admin_token))
        items = r.json()["items"]
        if items:
            entry = items[0]
            assert "log_id" in entry
            assert "status" in entry
            assert entry["status"] in ("sent", "error", "skipped")
            print(f"PASS: log entry structure valid, status={entry['status']}")
        else:
            print("INFO: log is empty (no entries yet)")

    def test_agent_blocked_from_log(self, agent_token):
        r = requests.get(f"{BASE_URL}/api/workflows/log", headers=auth_headers(agent_token))
        assert r.status_code == 403
        print("PASS: agent blocked from log")
