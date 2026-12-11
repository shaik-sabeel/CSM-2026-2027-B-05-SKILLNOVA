"""Resume: ATS checks, honest rewrites (no invented facts), PDF reading."""
import os

import pytest
from fastapi.testclient import TestClient

import main
from models import llm, resume_analyzer as ra

client = TestClient(main.app)
FIX = os.path.join(os.path.dirname(__file__), "fixtures", "resume.pdf")
RESUME = """ALEX STUDENT
alex@college.edu | +91 98765 43210 | github.com/alex
EDUCATION
B.Tech CSE 2026
SKILLS
Python, React, SQL
PROJECTS
- Worked on a web app for students using React and Python.
- Built a chatbot with Python that answered 200 FAQs.
"""


def test_rewrite_check_catches_invented_skills_and_numbers():
    assert ra.rewrite_problems("Responsible for the database part.", "Designed the PostgreSQL database for 500 users") == [
        'adds "postgresql", which is not in the original',
        "adds the number 500, which is not in the original (use a placeholder like [X])",
    ]
    assert ra.rewrite_problems("Built a chatbot with Python that answered 200 FAQs.",
                               "Built a Python chatbot answering 200 FAQs, saving [X] hours a week") == []


def test_ats_checks_and_jd_match_without_ai():
    r = ra.analyze_resume(RESUME, "Needs React, Node.js and Docker")
    c = r["ats_checks"]
    assert c["has_email"] and c["has_phone"] and c["has_links"]
    assert c["sections"] == {"education": True, "skills": True, "projects": True, "experience": False}
    assert c["bullets"] == 2 and c["quantified_bullets"] == 1
    assert r["missing_skills"] == ["node.js", "docker"] and r["jd_match_percent"] == 33
    assert r["graded_by"] == "rules" and r["bullet_rewrites"] == []
    assert any("Worked on" in s or "action verbs" in s for s in r["suggestions"])


def test_bad_ai_rewrites_are_fixed_or_dropped(monkeypatch):
    monkeypatch.setattr(llm, "is_enabled", lambda: True)
    calls = []

    def fake(system, prompt, schema, **kw):
        calls.append(prompt)
        if len(calls) == 1:
            return schema(jd_required_skills=["Kubernetes"], top_suggestions=["x"], rewrites=[
                {"original": "Worked on a web app for students using React and Python.",
                 "improved": "Developed a React and Python web app used by [X] students", "why": "action verb"},
                {"original": "Built a chatbot with Python that answered 200 FAQs.",
                 "improved": "Built a Python and Docker chatbot answering 5000 FAQs", "why": "numbers"},
                {"original": "A bullet the student never wrote", "improved": "Invented", "why": "?"},
            ])
        return schema(rewrites=[{"original": "Built a chatbot with Python that answered 200 FAQs.",
                                 "improved": "Still uses Docker", "why": "?"}])

    monkeypatch.setattr(llm, "ask_json", fake)
    r = ra.analyze_resume(RESUME, "React developer")
    assert [w["original"][:9] for w in r["bullet_rewrites"]] == ["Worked on"]
    assert "added facts that are not in the original" in calls[1]
    assert "kubernetes" in r["jd_skills"]


def test_pdf_text_is_extracted():
    r = client.post("/ai/resume/parse-pdf", content=open(FIX, "rb").read(), headers={"content-type": "application/pdf"})
    assert r.status_code == 200
    assert "ALEX STUDENT" in r.json()["text"] and "chatbot" in r.json()["text"]


@pytest.mark.parametrize("data,msg", [(b"", "empty"), (b"hello world", "not a PDF"), (b"%PDF-1.4 broken", "Could not read")])
def test_bad_pdfs_get_clear_messages(data, msg):
    r = client.post("/ai/resume/parse-pdf", content=data, headers={"content-type": "application/pdf"})
    assert r.status_code == 400 and msg in r.json()["detail"]
