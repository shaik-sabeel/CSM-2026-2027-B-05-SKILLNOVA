"""AI roadmaps: turning the LLM plan into the app's roadmap, fallbacks, rejection."""
import pytest
from fastapi.testclient import TestClient

from models import llm, roadmap_generator as rg


def _plan(phases=3, topics=2, hours=10, learnable=True):
    return rg.RoadmapPlan(
        skill_title="Public Speaking",
        is_learnable_skill=learnable,
        summary="Speak clearly and confidently.",
        phases=[{
            "title": f"Stage {p}",
            "topics": [{"name": f"Topic {p}.{t}", "subtopics": ["a", "b"], "practice": ["Record a 2-minute talk"],
                        "est_hours": hours, "search_queries": ["public speaking tips"]} for t in range(topics)],
            "project_options": [{"title": "Talk video", "difficulty": "Beginner", "est_hours": 4,
                                 "description": "Record and share a talk", "key_features": ["script", "video"]}],
        } for p in range(phases)],
        interview_topics=["a", "b", "c"],
    )


def test_build_gives_ids_weeks_prerequisites_and_links():
    r = rg.build_from_plan(_plan(), "beginner", total_weeks=6, hours_per_week=5)
    topics = [t for p in r["phases"] for t in p["topics"]]
    assert [t["id"] for t in topics] == ["t1", "t2", "t3", "t4", "t5", "t6"]
    assert topics[0]["prerequisites"] == [] and topics[1]["prerequisites"] == ["t1"]
    assert [p["weeks"] for p in r["phases"]] == [[1, 2], [3, 4], [5, 6]]
    assert r["phases"][0]["project_options"][0]["id"] == "p1-a"
    assert r["phases"][0]["project_options"][0]["github_template"].startswith("https://github.com/search")
    assert all(res["url"].startswith("https://") for t in topics for res in t["pre_resolved_resources"])
    assert r["generated_by"] == "ai" and r["total_sections"] == 6


def test_hours_are_scaled_to_the_time_budget():
    r = rg.build_from_plan(_plan(hours=40), "beginner", total_weeks=4, hours_per_week=5)  # 240h planned, 20h budget
    assert r["total_course_hours"] <= 20


def test_duplicate_topic_names_are_rejected():
    with pytest.raises(ValueError):
        rg.RoadmapPlan(skill_title="x y", is_learnable_skill=True, summary="", interview_topics=["a", "b", "c"],
                       phases=[{"title": "p", "topics": [{"name": "Same", "subtopics": ["a", "b"], "practice": ["x"],
                                                          "est_hours": 2, "search_queries": ["q"]}] * 2,
                                "project_options": [{"title": "pp", "difficulty": "Beginner", "est_hours": 3,
                                                     "description": "long enough text", "key_features": ["a", "b"]}]}] * 3)


def test_uses_ai_plan_when_llm_works(monkeypatch):
    monkeypatch.setattr(llm, "is_enabled", lambda: True)
    monkeypatch.setattr(llm, "ask_json", lambda *a, **k: _plan())
    assert rg.generate_roadmap("Public Speaking", "beginner", 6, 5)["generated_by"] == "ai"


def test_falls_back_to_template_when_llm_fails(monkeypatch):
    monkeypatch.setattr(llm, "is_enabled", lambda: True)

    def down(*a, **k):
        raise llm.LLMUnavailable("busy")

    monkeypatch.setattr(llm, "ask_json", down)
    assert rg.generate_roadmap("Python", "beginner", 8, 10)["generated_by"] == "template"


def test_not_a_skill_is_a_400(monkeypatch):
    import main
    monkeypatch.setattr(llm, "is_enabled", lambda: True)
    monkeypatch.setattr(llm, "ask_json", lambda *a, **k: _plan(learnable=False))
    r = TestClient(main.app).post("/ai/roadmap", json={"skill": "asdf qwerty"})
    assert r.status_code == 400 and "does not look like a skill" in r.json()["detail"]
