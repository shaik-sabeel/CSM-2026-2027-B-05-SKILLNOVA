"""HTTP endpoints of the AI service."""
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_health():
    assert client.get("/").json()["status"] == "online"


def test_roadmap_has_phases_and_topics():
    r = client.post("/ai/roadmap", json={"skill": "Python"}).json()
    assert len(r["phases"]) == 4
    assert all(p["topics"] for p in r["phases"])


def test_amber_band_lightens_roadmap():
    green = client.post("/ai/roadmap", json={"skill": "Python"}).json()
    amber = client.post("/ai/roadmap", json={"skill": "Python", "wellbeing_band": "Amber"}).json()
    hours = lambda rm: sum(t["est_hours"] for p in rm["phases"] for t in p["topics"])
    assert amber["wellbeing_adjusted"] is True
    assert hours(amber) < hours(green)


def test_wellbeing_analyze_returns_dashboard_and_safety():
    r = client.post("/ai/wellbeing/analyze", json={"assessment_answers": [1] * 6, "mood_rating": 3}).json()
    assert {"wbi_score", "band", "dashboard", "safety_eval", "is_crisis"} <= r.keys()


def test_bad_repo_url_is_400():
    r = client.post("/ai/repo/analyze", json={"repo_url": "not a url"})
    assert r.status_code == 400
    assert "GitHub" in r.json()["detail"]


def test_missing_field_is_422():
    assert client.post("/ai/tutor/chat", json={}).status_code == 422
