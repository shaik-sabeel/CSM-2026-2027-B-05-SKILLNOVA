"""
One place for every language-model (LLM) call.

- Provider: Groq (OpenAI-compatible API). Set GROQ_API_KEY in apps/ai/.env.
- Every call has a timeout, one retry for network/server errors, and a token limit.
- `ask_json` makes the model answer in JSON and checks it against a Pydantic
  schema; if the answer does not fit, the model is asked once more with the error.
- Answers to the same question (temperature 0) are cached in memory.
- No key, provider down, or bad answers -> LLMUnavailable. Every feature that
  uses the LLM catches it and falls back to its rule-based version, so the app
  keeps working (and tests never need the internet).
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import time
from collections import OrderedDict
from typing import Any, Dict, List, Optional, Sequence, Type, TypeVar, Union

import requests
from pydantic import BaseModel, ValidationError

log = logging.getLogger("skillnova.llm")

T = TypeVar("T", bound=BaseModel)

GROQ_URL = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").rstrip("/") + "/chat/completions"

# Model names can be changed in .env without code changes.
MODELS = {
    "smart": os.getenv("LLM_MODEL_SMART", "openai/gpt-oss-120b"),  # roadmaps, tutor, interview judging
    "fast": os.getenv("LLM_MODEL_FAST", "openai/gpt-oss-20b"),  # short, simple tasks
    "safety": os.getenv("LLM_MODEL_SAFETY", "openai/gpt-oss-safeguard-20b"),  # crisis judge
}

TIMEOUT_S = float(os.getenv("LLM_TIMEOUT_S", "30"))
MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", "2000"))
MAX_WAIT_S = float(os.getenv("LLM_MAX_WAIT_S", "6"))


class LLMUnavailable(Exception):
    """The LLM could not give a usable answer; use the rule-based fallback."""


class ProviderError(LLMUnavailable):
    def __init__(self, status: int, message: str, retry_after: float = 0.0):
        super().__init__(f"provider returned {status}: {message}")
        self.status = status
        self.retry_after = retry_after

    @property
    def retryable(self) -> bool:
        # 429 rate limit, 5xx server errors, and Groq's "json_validate_failed"
        # (the model produced broken JSON; a second try usually works).
        return self.status == 429 or self.status >= 500 or "json_validate_failed" in str(self)


def api_key() -> str:
    return os.getenv("GROQ_API_KEY", "").strip()


def is_enabled() -> bool:
    return bool(api_key()) and os.getenv("LLM_DISABLED", "").lower() not in ("1", "true", "yes")


# --- tiny in-memory cache (temperature-0 answers only) ------------------------
_CACHE: "OrderedDict[str, str]" = OrderedDict()
_CACHE_MAX = 256


def _cache_key(model: str, messages: List[Dict[str, str]], extra: Dict[str, Any]) -> str:
    raw = json.dumps({"m": model, "msgs": messages, "x": extra}, sort_keys=True)
    return hashlib.sha256(raw.encode()).hexdigest()


def clear_cache() -> None:
    _CACHE.clear()


# --- transport (replaced in tests) --------------------------------------------
def _post(payload: Dict[str, Any]) -> Dict[str, Any]:
    res = requests.post(
        GROQ_URL,
        headers={"Authorization": f"Bearer {api_key()}", "Content-Type": "application/json"},
        json=payload,
        timeout=TIMEOUT_S,
    )
    if res.status_code >= 400:
        # Never log the key; the body is safe to log (error message only).
        try:
            retry_after = float(res.headers.get("retry-after", "0"))
        except ValueError:
            retry_after = 0.0
        raise ProviderError(res.status_code, res.text[:200], retry_after)
    return res.json()


def _call(model: str, messages: List[Dict[str, str]], temperature: float, max_tokens: int, json_mode: bool) -> str:
    payload: Dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_completion_tokens": max_tokens,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    last_err: Optional[Exception] = None
    for attempt in range(2):  # one retry on network / 5xx / rate-limit errors
        try:
            started = time.monotonic()
            data = _post(payload)
            content = (data.get("choices") or [{}])[0].get("message", {}).get("content") or ""
            log.info("llm %s ok in %.1fs (%s tokens)", model, time.monotonic() - started,
                     (data.get("usage") or {}).get("total_tokens", "?"))
            if not content.strip():
                raise LLMUnavailable("empty answer")
            return content
        except (requests.RequestException, LLMUnavailable) as err:
            last_err = err
            retryable = isinstance(err, requests.RequestException) or (isinstance(err, ProviderError) and err.retryable)
            if attempt == 0 and retryable:
                # Rate limit: wait as long as the provider asks, but never more than MAX_WAIT_S
                # (a student should not wait long; the rule-based fallback answers instead).
                wait = getattr(err, "retry_after", 0.0) or 1.0
                if wait > MAX_WAIT_S:
                    break
                time.sleep(wait)
                continue
            break
    raise LLMUnavailable(str(last_err))


def ask_text(
    system: str,
    user: str,
    *,
    model: Union[str, Sequence[str]] = "smart",
    temperature: float = 0.3,
    max_tokens: int = MAX_TOKENS,
) -> str:
    """Plain-text answer (`model` can be a list, as in ask_json)."""
    if not is_enabled():
        raise LLMUnavailable("no GROQ_API_KEY")
    if not isinstance(model, str):
        last: Optional[LLMUnavailable] = None
        for m in model:
            try:
                return ask_text(system, user, model=m, temperature=temperature, max_tokens=max_tokens)
            except LLMUnavailable as err:
                last = err
        raise last or LLMUnavailable("no model given")
    name = MODELS.get(model, model)
    messages = [{"role": "system", "content": system}, {"role": "user", "content": user}]
    key = _cache_key(name, messages, {"t": temperature, "mt": max_tokens}) if temperature == 0 else None
    if key and key in _CACHE:
        _CACHE.move_to_end(key)
        return _CACHE[key]
    out = _call(name, messages, temperature, max_tokens, json_mode=False)
    if key:
        _CACHE[key] = out
        if len(_CACHE) > _CACHE_MAX:
            _CACHE.popitem(last=False)
    return out


def ask_json(
    system: str,
    user: str,
    schema: Type[T],
    *,
    model: Union[str, Sequence[str]] = "smart",
    temperature: float = 0.2,
    max_tokens: int = MAX_TOKENS,
) -> T:
    """JSON answer checked against `schema`. Retries once with the validation error.

    `model` can be a list, e.g. ("smart", "fast"): if the first model is busy or
    fails, the next one is tried (each Groq model has its own rate limit).
    """
    if not is_enabled():
        raise LLMUnavailable("no GROQ_API_KEY")
    if not isinstance(model, str):
        last: Optional[LLMUnavailable] = None
        for m in model:
            try:
                return ask_json(system, user, schema, model=m, temperature=temperature, max_tokens=max_tokens)
            except LLMUnavailable as err:
                log.warning("model %s failed (%s); trying the next one", m, str(err)[:120])
                last = err
        raise last or LLMUnavailable("no model given")
    name = MODELS.get(model, model)
    shape = json.dumps(schema.model_json_schema())
    sys_msg = f"{system}\n\nReply with ONE JSON object only, no other text. It must match this JSON Schema:\n{shape}"
    messages = [{"role": "system", "content": sys_msg}, {"role": "user", "content": user}]

    key = _cache_key(name, messages, {"t": temperature, "mt": max_tokens}) if temperature == 0 else None
    if key and key in _CACHE:
        return schema.model_validate_json(_CACHE[key])

    for attempt in range(2):
        raw = _call(name, messages, temperature, max_tokens, json_mode=True)
        try:
            obj = schema.model_validate_json(_strip_fences(raw))
            if key:
                _CACHE[key] = obj.model_dump_json()
                if len(_CACHE) > _CACHE_MAX:
                    _CACHE.popitem(last=False)
            return obj
        except (ValidationError, ValueError) as err:
            log.warning("llm answer did not match %s (attempt %d): %s", schema.__name__, attempt + 1, str(err)[:300])
            messages = messages + [
                {"role": "assistant", "content": raw[:4000]},
                {"role": "user", "content": f"That JSON was not valid for the schema: {str(err)[:800]}. Reply again with corrected JSON only."},
            ]
    raise LLMUnavailable(f"answer did not match {schema.__name__}")


def _strip_fences(text: str) -> str:
    t = text.strip()
    if t.startswith("```"):
        t = t.split("\n", 1)[1] if "\n" in t else ""
        if t.rstrip().endswith("```"):
            t = t.rstrip()[:-3]
    return t.strip()


def status() -> Dict[str, Any]:
    """For the health endpoint: is the LLM configured (never shows the key)."""
    return {"enabled": is_enabled(), "provider": "groq", "models": MODELS}
