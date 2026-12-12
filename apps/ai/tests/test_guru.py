"""Mental Guru: crisis never reaches the AI; AI only with consent; unsafe replies blocked."""
from models import llm, mental_guru as mg


def _ai(monkeypatch, reply):
    calls = []
    monkeypatch.setattr(llm, "is_enabled", lambda: True)

    def fake(system, prompt, schema, **kw):
        calls.append(prompt)
        return schema(**reply)

    monkeypatch.setattr(llm, "ask_json", fake)
    return calls


OK = {"reply_markdown": "That sounds stressful. Try one small step at a time.", "feeling_named": "Exam stress",
      "exercise": {"title": "Box breathing", "steps": ["In 4", "Hold 4", "Out 4"]}, "suggest_counsellor": True}


def test_crisis_never_goes_to_the_ai(monkeypatch):
    calls = _ai(monkeypatch, OK)
    r = mg.get_guru_reply("I want to kill myself", 1, [], use_ai=True)
    assert r["is_crisis"] is True and r["engine"] == "offline" and calls == []


def test_ai_only_with_consent(monkeypatch):
    calls = _ai(monkeypatch, OK)
    assert mg.get_guru_reply("exams are stressful", 3, [], use_ai=False)["engine"] == "offline"
    r = mg.get_guru_reply("exams are stressful", 3, [{"from": "student", "text": "hello"}], use_ai=True)
    assert r["engine"] == "ai" and r["emotion_tag"] == "Exam stress"
    assert "Talk to a Counsellor" in r["response"] and r["grounding_technique"]["steps"] == ["In 4", "Hold 4", "Out 4"]
    assert "Student: hello" in calls[0]


def test_medication_or_diagnosis_replies_are_blocked(monkeypatch):
    _ai(monkeypatch, {**OK, "reply_markdown": "You have depression. Take 50 mg of something."})
    assert mg.get_guru_reply("I feel low", 2, [], use_ai=True)["engine"] == "offline"


def test_ai_failure_falls_back(monkeypatch):
    monkeypatch.setattr(llm, "is_enabled", lambda: True)

    def down(*a, **k):
        raise llm.LLMUnavailable("busy")

    monkeypatch.setattr(llm, "ask_json", down)
    assert mg.get_guru_reply("I feel low", 2, [], use_ai=True)["engine"] == "offline"
