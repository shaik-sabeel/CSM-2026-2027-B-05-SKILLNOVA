"""Tutor: knowledge base, grounded answers, citations and fallbacks."""
import pytest

from models import knowledge_base, llm, rag_tutor


def test_knowledge_base_loads_all_notes():
    kb = knowledge_base.get_kb()
    assert len({c.file for c in kb.chunks}) >= 26
    assert all(c.source and c.title for c in kb.chunks)


@pytest.mark.parametrize("q,expected", [
    ("explain binary search", "sorting-searching"),
    ("where vs having in sql", "sql-group-by"),
    ("tcp vs udp", "computer-networks"),
    ("what is the gil in python", "python-asyncio"),
])
def test_keyword_search_finds_the_right_note(q, expected):
    hit = knowledge_base.get_kb().search(q, 1)[0]
    assert hit.chunk.file.startswith(expected)
    assert hit.relevant


def test_without_llm_shows_the_note_itself():
    r = rag_tutor.generate_tutor_response("explain binary search")
    assert r["engine"] == "notes"
    assert r["grounded"] is True
    assert r["citations"] and r["citations"][0]["source"]


def test_without_llm_off_topic_says_no_notes():
    r = rag_tutor.generate_tutor_response("how do I bake a chocolate cake")
    assert r["grounded"] is False
    assert r["citations"] == []
    assert "don't have notes" in r["answer"]


def _fake_llm(monkeypatch, answer):
    monkeypatch.setattr(llm, "is_enabled", lambda: True)
    seen = {}

    def ask_json(system, user, schema, **kw):
        seen["prompt"] = user
        return schema(**answer)

    monkeypatch.setattr(llm, "ask_json", ask_json)
    return seen


def test_llm_answer_keeps_only_real_citations(monkeypatch):
    seen = _fake_llm(monkeypatch, {"answer_markdown": "Halve the range [1].", "grounded": True,
                                   "sources_used": [1, 1, 9], "follow_up_questions": ["a", "b", "c", "d"][:3]})
    r = rag_tutor.generate_tutor_response("explain binary search", "explain")
    assert r["engine"] == "llm+notes"
    assert r["grounded"] is True
    assert len(r["citations"]) == 1  # [1] once; [9] does not exist
    assert "[1]" in seen["prompt"] and "Student's question: explain binary search" in seen["prompt"]


def test_llm_saying_not_grounded_drops_citations(monkeypatch):
    _fake_llm(monkeypatch, {"answer_markdown": "This is not in the course notes...", "grounded": False, "sources_used": [1]})
    r = rag_tutor.generate_tutor_response("what is a heap")
    assert r["grounded"] is False and r["citations"] == []


def test_llm_failure_falls_back_to_notes(monkeypatch):
    monkeypatch.setattr(llm, "is_enabled", lambda: True)

    def broken(*a, **k):
        raise llm.LLMUnavailable("down")

    monkeypatch.setattr(llm, "ask_json", broken)
    r = rag_tutor.generate_tutor_response("explain binary search")
    assert r["engine"] == "notes" and r["grounded"] is True


def test_unknown_mode_becomes_explain():
    assert rag_tutor.generate_tutor_response("binary search", mode="hack")["mode"] == "explain"
