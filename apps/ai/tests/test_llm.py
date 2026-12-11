"""The LLM helper, with a fake provider (no internet)."""
import json

import pytest
from pydantic import BaseModel

from models import llm


class Capital(BaseModel):
    city: str


@pytest.fixture
def fake(monkeypatch):
    """Replace the HTTP call; `answers` is a list of replies (str or exception)."""
    calls = []

    def install(*answers):
        queue = list(answers)

        def _post(payload):
            calls.append(payload)
            a = queue.pop(0)
            if isinstance(a, Exception):
                raise a
            return {"choices": [{"message": {"content": a}}], "usage": {"total_tokens": 10}}

        monkeypatch.setattr(llm, "_post", _post)
        monkeypatch.setattr(llm, "is_enabled", lambda: True)
        monkeypatch.setattr(llm.time, "sleep", lambda s: None)
        llm.clear_cache()
        return calls

    return install


def test_valid_json_is_parsed(fake):
    calls = fake('{"city": "New Delhi"}')
    assert llm.ask_json("sys", "q", Capital).city == "New Delhi"
    assert calls[0]["response_format"] == {"type": "json_object"}
    assert "JSON Schema" in calls[0]["messages"][0]["content"]


def test_bad_json_is_retried_with_the_error(fake):
    calls = fake('{"town": "x"}', '```json\n{"city": "Paris"}\n```')
    assert llm.ask_json("sys", "q", Capital).city == "Paris"
    assert "not valid for the schema" in calls[1]["messages"][-1]["content"]


def test_gives_up_after_two_bad_answers(fake):
    fake("nope", "still nope")
    with pytest.raises(llm.LLMUnavailable):
        llm.ask_json("sys", "q", Capital)


def test_rate_limit_waits_then_retries(fake):
    calls = fake(llm.ProviderError(429, "slow down", retry_after=2), '{"city": "Rome"}')
    assert llm.ask_json("sys", "q", Capital).city == "Rome"
    assert len(calls) == 2


def test_long_rate_limit_wait_falls_back_instead(fake):
    fake(llm.ProviderError(429, "wait a minute", retry_after=60))
    with pytest.raises(llm.LLMUnavailable):
        llm.ask_json("sys", "q", Capital)


def test_bad_request_is_not_retried(fake):
    calls = fake(llm.ProviderError(400, "bad"), '{"city": "x"}')
    with pytest.raises(llm.LLMUnavailable):
        llm.ask_text("sys", "q")
    assert len(calls) == 1


def test_temperature_zero_answers_are_cached(fake):
    calls = fake('{"city": "Oslo"}')
    for _ in range(3):
        assert llm.ask_json("sys", "same question", Capital, temperature=0).city == "Oslo"
    assert len(calls) == 1


def test_no_key_means_unavailable(monkeypatch):
    monkeypatch.setattr(llm, "is_enabled", lambda: False)
    with pytest.raises(llm.LLMUnavailable):
        llm.ask_text("sys", "q")


def test_status_never_shows_the_key(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "gsk_secret_value")
    assert "gsk_secret_value" not in json.dumps(llm.status())


def test_busy_model_falls_back_to_the_next(fake):
    calls = fake(llm.ProviderError(429, "busy", retry_after=60), '{"city": "Pune"}')
    assert llm.ask_json("sys", "q", Capital, model=("smart", "fast")).city == "Pune"
    assert [c["model"] for c in calls] == [llm.MODELS["smart"], llm.MODELS["fast"]]


def test_broken_json_from_provider_is_retried(fake):
    calls = fake(llm.ProviderError(400, '{"error":{"code":"json_validate_failed"}}'), '{"city": "Goa"}')
    assert llm.ask_json("sys", "q", Capital).city == "Goa"
    assert len(calls) == 2
