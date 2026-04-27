"""Backend API tests for Lumina Stays / Legal Associates app"""
import requests
import os

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://code-preview.stage-preview.emergentagent.com").rstrip("/")


# Health check
class TestHealth:
    def test_health_check(self):
        r = requests.get(f"{BASE_URL}/api/health")
        assert r.status_code == 200
        data = r.json()
        assert data.get("status") == "healthy"


# Auth routes
class TestAuth:
    def test_login_invalid_credentials(self):
        r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": "bad@test.com", "password": "wrongpass"})
        assert r.status_code in [401, 422]

    def test_signup_and_login(self):
        import uuid
        email = f"TEST_{uuid.uuid4().hex[:8]}@test.com"
        password = "TestPass123!"
        # Signup
        r = requests.post(f"{BASE_URL}/api/auth/signup", json={"email": email, "password": password, "name": "Test User"})
        assert r.status_code == 200
        data = r.json()
        assert "access_token" in data
        token = data["access_token"]

        # Login
        r2 = requests.post(f"{BASE_URL}/api/auth/login", json={"email": email, "password": password})
        assert r2.status_code == 200
        d2 = r2.json()
        assert "access_token" in d2

        # /me endpoint
        r3 = requests.get(f"{BASE_URL}/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert r3.status_code == 200
        me = r3.json()
        assert me.get("email") == email

    def test_me_unauthenticated(self):
        r = requests.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 401


# Leads routes
class TestLeads:
    def test_contact_submission(self):
        payload = {
            "name": "TEST_Contact User",
            "email": "test_contact@example.com",
            "phone": "1234567890",
            "inquiry_type": "general",
            "message": "This is a test message from automated testing."
        }
        r = requests.post(f"{BASE_URL}/api/leads/contact", json=payload)
        assert r.status_code == 200
        data = r.json()
        assert "message" in data

    def test_contact_missing_required_fields(self):
        r = requests.post(f"{BASE_URL}/api/leads/contact", json={"email": "test@example.com"})
        assert r.status_code == 422

    def test_newsletter_subscription(self):
        import uuid
        email = f"TEST_{uuid.uuid4().hex[:8]}@newsletter.com"
        r = requests.post(f"{BASE_URL}/api/leads/newsletter", json={"email": email})
        assert r.status_code == 200


