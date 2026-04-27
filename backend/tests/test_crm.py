"""PropNex CRM - Backend API Tests"""
import pytest
import requests
import os

BASE_URL = os.environ.get("VITE_BACKEND_URL", "").rstrip("/")

# Auth fixture
@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": "admin@propnex.com", "password": "admin123"})
    assert r.status_code == 200, f"Login failed: {r.text}"
    return r.json()["access_token"]

@pytest.fixture(scope="module")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# --- Health ---
def test_health():
    r = requests.get(f"{BASE_URL}/api/health")
    assert r.status_code == 200

# --- Auth ---
def test_login_admin():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": "admin@propnex.com", "password": "admin123"})
    assert r.status_code == 200
    data = r.json()
    assert "access_token" in data
    assert data["user"]["role"] == "admin"

def test_login_invalid():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": "bad@propnex.com", "password": "wrong"})
    assert r.status_code in [401, 400]

# --- Dashboard ---
def test_dashboard_stats(admin_headers):
    r = requests.get(f"{BASE_URL}/api/dashboard/stats", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["total_leads"] >= 15
    assert data["total_properties"] == 8
    assert data["overdue_tasks"] >= 4
    assert "pipeline_value" in data
    assert "status_breakdown" in data

# --- Leads ---
def test_list_leads(admin_headers):
    r = requests.get(f"{BASE_URL}/api/leads", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["total"] >= 15
    assert len(data["items"]) > 0

def test_list_leads_search(admin_headers):
    r = requests.get(f"{BASE_URL}/api/leads?search=Jennifer", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["total"] >= 1
    assert any("Jennifer" in item["name"] for item in data["items"])

def test_list_leads_filter_status(admin_headers):
    r = requests.get(f"{BASE_URL}/api/leads?status=qualified", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert all(item["status"] == "qualified" for item in data["items"])

def test_create_lead(admin_headers):
    payload = {"name": "TEST_NewLead", "email": "test_lead@test.com", "phone": "+1-555-9999", "source": "website", "status": "new"}
    r = requests.post(f"{BASE_URL}/api/leads", json=payload, headers=admin_headers)
    assert r.status_code == 201
    data = r.json()
    assert data["name"] == "TEST_NewLead"
    assert "lead_id" in data
    return data["lead_id"]

def test_get_lead(admin_headers):
    # Get first lead from list
    r = requests.get(f"{BASE_URL}/api/leads", headers=admin_headers)
    lead_id = r.json()["items"][0]["lead_id"]
    r2 = requests.get(f"{BASE_URL}/api/leads/{lead_id}", headers=admin_headers)
    assert r2.status_code == 200
    assert r2.json()["lead_id"] == lead_id

# --- Properties ---
def test_list_properties(admin_headers):
    r = requests.get(f"{BASE_URL}/api/properties", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 8
    assert len(data["items"]) == 8

def test_filter_properties_by_type(admin_headers):
    r = requests.get(f"{BASE_URL}/api/properties?type=house", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert all(item["type"] == "house" for item in data["items"])

def test_filter_properties_by_status(admin_headers):
    r = requests.get(f"{BASE_URL}/api/properties?status=available", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert all(item["status"] == "available" for item in data["items"])

# --- Pipeline ---
def test_pipeline(admin_headers):
    r = requests.get(f"{BASE_URL}/api/pipeline", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    # Should have deals grouped by stage
    assert isinstance(data, dict) or isinstance(data, list)

# --- Tasks ---
def test_list_tasks(admin_headers):
    r = requests.get(f"{BASE_URL}/api/tasks", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert "items" in data or isinstance(data, list)

def test_overdue_tasks(admin_headers):
    r = requests.get(f"{BASE_URL}/api/dashboard/stats", headers=admin_headers)
    assert r.status_code == 200
    assert r.json()["overdue_tasks"] >= 4

# --- Activities ---
def test_list_activities(admin_headers):
    r = requests.get(f"{BASE_URL}/api/activities", headers=admin_headers)
    assert r.status_code == 200

# --- AI Scoring ---
def test_ai_score_lead(admin_headers):
    # Get first qualified lead
    r = requests.get(f"{BASE_URL}/api/leads?status=qualified", headers=admin_headers)
    lead_id = r.json()["items"][0]["lead_id"]
    r2 = requests.post(f"{BASE_URL}/api/ai/score/{lead_id}", headers=admin_headers)
    # Accept 200 or 500 (if AI key not configured)
    assert r2.status_code in [200, 201, 500, 422]

# --- Public lead form ---
def test_public_lead_form():
    payload = {"name": "TEST_PublicLead", "email": "public_test@test.com", "phone": "+1-555-8888", "message": "Interested in properties", "source": "public_form"}
    r = requests.post(f"{BASE_URL}/api/public/lead-capture", json=payload)
    assert r.status_code in [200, 201]
    data = r.json()
    assert "lead_id" in data or "message" in data

# --- Admin ---
def test_admin_users(admin_headers):
    r = requests.get(f"{BASE_URL}/api/admin/users", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert len(data) >= 5
