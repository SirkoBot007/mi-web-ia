"""Phase 8 — Feed Connector backend tests"""
import pytest
import requests
import os
import json
import io

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "https://code-preview.stage-preview.emergentagent.com").rstrip("/")
# Internal URL for auth-protected endpoints (external proxy strips auth headers)
INTERNAL_URL = "http://localhost:8001"

# Auth helpers
def get_token(email, password):
    r = requests.post(f"{INTERNAL_URL}/api/auth/login", json={"email": email, "password": password})
    if r.status_code == 200:
        return r.json().get("access_token")
    return None

@pytest.fixture(scope="module")
def admin_headers():
    token = get_token("admin@propnex.com", "admin123")
    if not token:
        pytest.skip("Admin login failed")
    return {"Authorization": f"Bearer {token}"}

@pytest.fixture(scope="module")
def manager_headers():
    token = get_token("manager@propnex.com", "admin123")
    if not token:
        pytest.skip("Manager login failed")
    return {"Authorization": f"Bearer {token}"}

# Track created feed IDs for cleanup
created_feed_ids = []

class TestFeedCRUD:
    """Feed CRUD operations"""

    def test_list_feeds(self, admin_headers):
        r = requests.get(f"{INTERNAL_URL}/api/feeds", headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        assert "feeds" in data
        assert isinstance(data["feeds"], list)
        print(f"Found {len(data['feeds'])} existing feeds")

    def test_create_webhook_feed(self, admin_headers):
        r = requests.post(f"{INTERNAL_URL}/api/feeds", json={
            "name": "TEST_Webhook Feed",
            "ingestion_method": "webhook",
            "preset": "rightmove",
        }, headers=admin_headers)
        assert r.status_code == 201
        data = r.json()
        assert data["name"] == "TEST_Webhook Feed"
        assert "feed_id" in data
        assert "webhook_secret" in data
        assert len(data["webhook_secret"]) > 0
        assert data["ingestion_method"] == "webhook"
        created_feed_ids.append(data["feed_id"])
        print(f"Created webhook feed: {data['feed_id']}")

    def test_create_upload_feed(self, admin_headers):
        r = requests.post(f"{INTERNAL_URL}/api/feeds", json={
            "name": "TEST_Upload Feed",
            "ingestion_method": "upload",
            "preset": "reso",
        }, headers=admin_headers)
        assert r.status_code == 201
        data = r.json()
        assert data["ingestion_method"] == "upload"
        created_feed_ids.append(data["feed_id"])

    def test_create_api_pull_feed(self, admin_headers):
        r = requests.post(f"{INTERNAL_URL}/api/feeds", json={
            "name": "TEST_API Pull Feed",
            "ingestion_method": "api_pull",
            "preset": "generic",
            "api_pull_url": "https://httpbin.org/json",
        }, headers=admin_headers)
        assert r.status_code == 201
        data = r.json()
        assert data["api_pull_url"] == "https://httpbin.org/json"
        created_feed_ids.append(data["feed_id"])

    def test_update_feed(self, admin_headers):
        if not created_feed_ids:
            pytest.skip("No feeds created")
        feed_id = created_feed_ids[0]
        r = requests.put(f"{INTERNAL_URL}/api/feeds/{feed_id}", json={
            "name": "TEST_Webhook Feed Updated"
        }, headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        assert data["name"] == "TEST_Webhook Feed Updated"

    def test_webhook_wrong_secret_returns_403(self, admin_headers):
        """Webhook with wrong secret must return 403"""
        if not created_feed_ids:
            pytest.skip("No feeds created")
        feed_id = created_feed_ids[0]
        r = requests.post(
            f"{INTERNAL_URL}/api/feeds/webhook/{feed_id}?secret=WRONG_SECRET",
            json={"listings": [{"agent_ref": "TEST-001", "price": 500000, "display_address": "Test"}]},
        )
        assert r.status_code == 403
        print("Webhook 403 on wrong secret: PASS")

    def test_webhook_correct_secret(self, admin_headers):
        """Webhook with correct secret syncs data"""
        if not created_feed_ids:
            pytest.skip("No feeds created")
        feed_id = created_feed_ids[0]
        # Get feed to get secret
        feeds_r = requests.get(f"{INTERNAL_URL}/api/feeds", headers=admin_headers)
        feed = next((f for f in feeds_r.json()["feeds"] if f["feed_id"] == feed_id), None)
        if not feed:
            pytest.skip("Feed not found")
        secret = feed["webhook_secret"]
        r = requests.post(
            f"{INTERNAL_URL}/api/feeds/webhook/{feed_id}?secret={secret}",
            json=[{"agent_ref": "RM-TEST-001", "price": 450000, "display_address": "1 Baker Street London", "town": "London", "bedrooms": 3}],
        )
        assert r.status_code == 200
        data = r.json()
        assert "stats" in data
        print(f"Webhook sync stats: {data['stats']}")


class TestFeedUpload:
    """Upload endpoint tests"""

    def test_upload_json(self, admin_headers):
        """Upload JSON to upload feed"""
        # Create a fresh upload feed
        r = requests.post(f"{INTERNAL_URL}/api/feeds", json={
            "name": "TEST_Upload JSON",
            "ingestion_method": "upload",
            "preset": "generic",
        }, headers=admin_headers)
        assert r.status_code == 201
        feed_id = r.json()["feed_id"]
        created_feed_ids.append(feed_id)

        sample = [
            {"id": "UPLOAD-001", "title": "Test Property 1", "price": 300000, "address": "1 Test St", "city": "London"},
            {"id": "UPLOAD-002", "title": "Test Property 2", "price": 400000, "address": "2 Test St", "city": "Manchester"},
        ]
        file_content = json.dumps(sample).encode()
        files = {"file": ("test.json", io.BytesIO(file_content), "application/json")}
        r2 = requests.post(f"{INTERNAL_URL}/api/feeds/{feed_id}/upload", files=files, headers=admin_headers)
        assert r2.status_code == 200
        stats = r2.json()["stats"]
        assert stats["received"] == 2
        assert stats["created"] == 2
        print(f"Upload stats: {stats}")

    def test_upload_deduplication(self, admin_headers):
        """Same external_id uploaded twice should update, not create"""
        r = requests.post(f"{INTERNAL_URL}/api/feeds", json={
            "name": "TEST_Dedup Feed",
            "ingestion_method": "upload",
            "preset": "generic",
        }, headers=admin_headers)
        assert r.status_code == 201
        feed_id = r.json()["feed_id"]
        created_feed_ids.append(feed_id)

        sample = [{"id": "DEDUP-001", "title": "Dedup Property", "price": 200000, "address": "99 Dedup Lane", "city": "Birmingham"}]
        file_content = json.dumps(sample).encode()

        # First upload
        files = {"file": ("test.json", io.BytesIO(file_content), "application/json")}
        r1 = requests.post(f"{INTERNAL_URL}/api/feeds/{feed_id}/upload", files=files, headers=admin_headers)
        assert r1.status_code == 200
        assert r1.json()["stats"]["created"] == 1

        # Second upload (same data)
        files2 = {"file": ("test.json", io.BytesIO(file_content), "application/json")}
        r2 = requests.post(f"{INTERNAL_URL}/api/feeds/{feed_id}/upload", files=files2, headers=admin_headers)
        assert r2.status_code == 200
        stats2 = r2.json()["stats"]
        assert stats2["created"] == 0, f"Expected 0 created (dedup), got {stats2['created']}"
        assert stats2["updated"] == 1, f"Expected 1 updated (dedup), got {stats2['updated']}"
        print(f"Dedup second upload stats: {stats2}")


class TestFeedTest:
    """Test mapping preview endpoint"""

    def test_mapping_preview(self, admin_headers):
        """POST /{id}/test returns mapped output without persisting"""
        r = requests.post(f"{INTERNAL_URL}/api/feeds", json={
            "name": "TEST_Mapping Test Feed",
            "ingestion_method": "upload",
            "preset": "generic",
        }, headers=admin_headers)
        assert r.status_code == 201
        feed_id = r.json()["feed_id"]
        created_feed_ids.append(feed_id)

        sample = {"id": "TEST-999", "title": "Preview Property", "price": 500000, "address": "Test Ave", "city": "London"}
        r2 = requests.post(f"{INTERNAL_URL}/api/feeds/{feed_id}/test", json={"sample": sample}, headers=admin_headers)
        assert r2.status_code == 200
        data = r2.json()
        assert "results" in data
        assert len(data["results"]) == 1
        result = data["results"][0]
        assert result["error"] is None
        assert result["output"]["title"] == "Preview Property"
        assert result["output"]["external_id"] == "TEST-999"
        print(f"Test mapping result: {result['output']}")


class TestFeedLog:
    """Sync log endpoints"""

    def test_recent_log(self, admin_headers):
        r = requests.get(f"{INTERNAL_URL}/api/feeds/log/recent", headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        assert "entries" in data
        print(f"Recent log entries: {len(data['entries'])}")

    def test_feed_log(self, admin_headers):
        feeds_r = requests.get(f"{INTERNAL_URL}/api/feeds", headers=admin_headers)
        feeds = feeds_r.json()["feeds"]
        if not feeds:
            pytest.skip("No feeds to test log")
        feed_id = feeds[0]["feed_id"]
        r = requests.get(f"{INTERNAL_URL}/api/feeds/{feed_id}/log", headers=admin_headers)
        assert r.status_code == 200
        assert "entries" in r.json()


class TestPresets:
    """Preset endpoints"""

    def test_list_presets(self, admin_headers):
        r = requests.get(f"{INTERNAL_URL}/api/feeds/presets", headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        assert "presets" in data
        assert len(data["presets"]) == 5
        preset_ids = [p["id"] for p in data["presets"]]
        for expected in ["reso", "rightmove", "bayut", "propertyguru", "generic"]:
            assert expected in preset_ids

    def test_get_preset(self, admin_headers):
        r = requests.get(f"{INTERNAL_URL}/api/feeds/presets/rightmove", headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        assert "mappings" in data
        assert len(data["mappings"]) > 0


class TestFeedDelete:
    """Delete feeds (cleanup)"""

    def test_delete_feeds(self, admin_headers):
        """Cleanup TEST_ feeds"""
        for feed_id in created_feed_ids:
            r = requests.delete(f"{INTERNAL_URL}/api/feeds/{feed_id}", headers=admin_headers)
            assert r.status_code == 200
            # Verify deleted
            feeds_r = requests.get(f"{INTERNAL_URL}/api/feeds", headers=admin_headers)
            remaining = [f for f in feeds_r.json()["feeds"] if f["feed_id"] == feed_id]
            assert len(remaining) == 0
        print(f"Deleted {len(created_feed_ids)} test feeds")
