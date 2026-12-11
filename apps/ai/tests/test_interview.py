"""AI interviewer: questions, judging, score caps, typed vs spoken, repo round, speech-to-text."""
import pytest
from fastapi.testclient import TestClient

import main
from models import interview_engine as ie, llm, repo_interviewer as repo, transcribe as tr

client = TestClient(main.app)


def judgement(**kw):
    base = dict(technical_accuracy=5, depth=4, structure=4, communication=5, covered_points=["a"], strengths=["clear"],
                improvements=["add numbers"], model_answer="A strong answer.", follow_up_question="Why?",
                is_off_topic_or_empty=False)
    base.update(kw)
    return ie.AnswerJudgement(**base)


@pytest.fixture
def ai(monkeypatch):
    monkeypatch.setattr(llm, "is_enabled", lambda: True)
    box = {}
    monkeypatch.setattr(llm, "ask_json", lambda *a, **k: box["answer"])
    return box


LONG = ("In my project I designed the API with validation, used transactions in PostgreSQL, added an index on "
        "user id and created at, measured with explain analyze and cut the query from 800 ms to 60 ms for users.")


def test_good_answer_scores_high_with_follow_up(ai):
    ai["answer"] = judgement()
    r = ie.ai_evaluate_answer("Q", LONG, 30, ideal_points=["x"])
    assert r["graded_by"] == "ai" and r["overall_score"] >= 80
    assert r["follow_up_question"] == "Why?" and r["ideal_sample_answer"]


def test_off_topic_answer_is_capped(ai):
    ai["answer"] = judgement(is_off_topic_or_empty=True)
    r = ie.ai_evaluate_answer("Q", LONG, 30)
    assert r["overall_score"] <= 20 and r["follow_up_question"] is None


def test_very_short_answer_is_capped(ai):
    ai["answer"] = judgement()
    assert ie.ai_evaluate_answer("Q", "Use a hash map.", 5)["overall_score"] <= 8


def test_typed_answer_has_no_pace(ai):
    ai["answer"] = judgement()
    r = ie.ai_evaluate_answer("Q", LONG, 5, spoken=False)
    assert r["speech_analytics"]["words_per_minute"] is None
    assert r["scores"]["pacing"] is None


def test_without_llm_rules_are_used():
    r = ie.ai_evaluate_answer("Q", LONG, 30)
    assert r["graded_by"] == "rules" and "overall_score" in r


def test_questions_fall_back_to_template_without_llm():
    r = ie.ai_interview_flow("Python React project", "Backend role with SQL", "Backend Engineer")
    assert r["generated_by"] == "template" and len(r["questions"]) == 5


def test_repo_round_uses_repo_details(monkeypatch):
    info = {"name": "demo", "owner": "me", "description": "A demo", "stars": 1, "language": "Python",
            "topics": [], "default_branch": "main", "languages": ["Python"], "readme": "# Demo", "files": ["api/app.py", "web/App.jsx"]}
    monkeypatch.setattr(repo, "fetch_repo", lambda o, r: info)
    out = repo.analyze_github_repo("https://github.com/me/demo")
    assert out["repo_name"] == "demo" and out["generated_by"] == "template"
    assert any("api" in q for q in out["tailored_questions"])


def test_repo_not_found_is_a_clear_400(monkeypatch):
    def missing(o, r):
        raise repo.RepoError("Repository not found. Check the link, and make sure the repository is public.")
    monkeypatch.setattr(repo, "fetch_repo", missing)
    res = client.post("/ai/repo/analyze", json={"repo_url": "https://github.com/me/nope"})
    assert res.status_code == 400 and "not found" in res.json()["detail"]


def test_transcribe_without_key_is_503():
    res = client.post("/ai/interview/transcribe", content=b"abc", headers={"content-type": "audio/webm"})
    assert res.status_code == 503


def test_transcribe_checks_type_and_size(monkeypatch):
    monkeypatch.setattr(llm, "is_enabled", lambda: True)
    with pytest.raises(tr.TranscribeError) as e:
        tr.transcribe(b"abc", "text/plain")
    assert e.value.status == 415
    with pytest.raises(tr.TranscribeError) as e:
        tr.transcribe(b"x" * (tr.MAX_BYTES + 1), "audio/webm")
    assert e.value.status == 413
