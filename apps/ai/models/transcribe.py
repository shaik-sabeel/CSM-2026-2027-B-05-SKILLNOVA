"""Speech-to-text for interview answers: Groq Whisper (whisper-large-v3-turbo).

The recording is sent to Groq for transcription and not stored by Skill Nova.
"""
from __future__ import annotations

import os
from typing import Any, Dict

import requests

from models import llm

MODEL = os.getenv("STT_MODEL", "whisper-large-v3-turbo")
URL = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").rstrip("/") + "/audio/transcriptions"
MAX_BYTES = 10 * 1024 * 1024  # about 10 minutes of compressed audio

EXT = {"audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-wav": "wav"}


class TranscribeError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def transcribe(audio: bytes, content_type: str) -> Dict[str, Any]:
    if not llm.is_enabled():
        raise TranscribeError(503, "Speech-to-text is not available right now. Please type your answer.")
    if not audio:
        raise TranscribeError(400, "The recording is empty.")
    if len(audio) > MAX_BYTES:
        raise TranscribeError(413, "The recording is too long (max about 10 minutes).")
    kind = (content_type or "").split(";")[0].strip().lower()
    if kind not in EXT:
        raise TranscribeError(415, "Unsupported audio format.")
    try:
        res = requests.post(
            URL,
            headers={"Authorization": f"Bearer {llm.api_key()}"},
            files={"file": (f"answer.{EXT[kind]}", audio, kind)},
            data={"model": MODEL, "response_format": "verbose_json", "language": "en", "temperature": "0"},
            timeout=60,
        )
    except requests.RequestException:
        raise TranscribeError(502, "Speech-to-text did not answer. Please try again or type your answer.")
    if res.status_code == 429:
        raise TranscribeError(429, "Speech-to-text is busy. Please wait a moment or type your answer.")
    if res.status_code >= 400:
        raise TranscribeError(502, "Speech-to-text could not read this recording. Please try again or type your answer.")
    data = res.json()
    return {"text": (data.get("text") or "").strip(), "duration_sec": round(float(data.get("duration") or 0), 1), "model": MODEL}
