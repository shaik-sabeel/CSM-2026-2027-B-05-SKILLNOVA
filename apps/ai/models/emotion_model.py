"""
Journal emotion model (runs on this server; text is not sent anywhere).

Model: SamLowe/roberta-base-go_emotions-onnx (RoBERTa fine-tuned on Google's
GoEmotions dataset, 28 emotions, 8-bit ONNX, ~125 MB), run with onnxruntime.
It is downloaded once from Hugging Face into apps/ai/.cache/models.

`analyse(text)` gives every emotion's probability, the top emotions, and a
stress probability built from the distress emotions (see STRESS_WEIGHTS).

If the model cannot be loaded (EMOTION_MODEL_DISABLED=1, no internet on the
first run, missing packages), `available()` is False and callers use the old
keyword method.
"""
from __future__ import annotations

import json
import logging
import os
import threading
from typing import Dict, List, Optional

import numpy as np

log = logging.getLogger("skillnova.emotion")

REPO = os.getenv("EMOTION_MODEL", "SamLowe/roberta-base-go_emotions-onnx")
AI_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.getenv("HF_MODEL_CACHE", os.path.join(AI_DIR, ".cache", "models"))

# How much each emotion counts towards "stress" (0..1). Combined as
# 1 - prod(1 - weight * probability), then lowered by strong positive emotion.
STRESS_WEIGHTS = {
    "fear": 1.0, "nervousness": 0.9, "sadness": 1.0, "grief": 1.0, "remorse": 0.7,
    "disappointment": 0.7, "anger": 0.6, "annoyance": 0.5, "embarrassment": 0.5,
    "disgust": 0.5, "confusion": 0.35,
}
POSITIVE = ("joy", "optimism", "gratitude", "relief", "pride", "love", "excitement",
            "amusement", "approval", "admiration", "caring")

_lock = threading.Lock()
_state: Dict[str, object] = {}


def _load() -> bool:
    if "ok" in _state:
        return bool(_state["ok"])
    with _lock:
        if "ok" in _state:
            return bool(_state["ok"])
        if os.getenv("EMOTION_MODEL_DISABLED", "").lower() in ("1", "true", "yes"):
            _state["ok"] = False
            return False
        try:
            import onnxruntime as ort
            from huggingface_hub import hf_hub_download
            from tokenizers import Tokenizer

            path = lambda f: hf_hub_download(REPO, f"onnx/{f}", cache_dir=CACHE)  # noqa: E731
            tok = Tokenizer.from_file(path("tokenizer.json"))
            tok.enable_truncation(512)
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = int(os.getenv("EMOTION_THREADS", "2"))
            sess = ort.InferenceSession(path("model_quantized.onnx"), opts, providers=["CPUExecutionProvider"])
            labels = json.load(open(path("config.json")))["id2label"]
            _state.update(ok=True, tok=tok, sess=sess, labels=[labels[str(i)] for i in range(len(labels))])
            log.info("emotion model loaded: %s", REPO)
        except Exception as err:
            log.warning("emotion model not available (%s); using keywords", err)
            _state["ok"] = False
        return bool(_state["ok"])


def available() -> bool:
    return _load()


def predict(text: str) -> Optional[Dict[str, float]]:
    """Probability (0..1) of each of the 28 emotions, or None if the model is off."""
    if not text or not text.strip() or not _load():
        return None
    enc = _state["tok"].encode(text)
    feeds = {
        "input_ids": np.array([enc.ids], dtype=np.int64),
        "attention_mask": np.array([enc.attention_mask], dtype=np.int64),
    }
    logits = _state["sess"].run(None, feeds)[0][0]
    probs = 1.0 / (1.0 + np.exp(-logits))  # multi-label: each emotion separately
    return {label: float(p) for label, p in zip(_state["labels"], probs)}


def stress_from(emotions: Dict[str, float]) -> float:
    keep = 1.0
    for name, w in STRESS_WEIGHTS.items():
        keep *= 1.0 - w * emotions.get(name, 0.0)
    stress = 1.0 - keep
    positive = max(emotions.get(n, 0.0) for n in POSITIVE)
    return float(np.clip(stress * (1.0 - 0.5 * positive), 0.0, 1.0))


def top(emotions: Dict[str, float], n: int = 3) -> List[Dict[str, float]]:
    return [{"emotion": k, "probability": round(v, 3)} for k, v in sorted(emotions.items(), key=lambda kv: -kv[1])[:n]]


MODEL_NAME = "RoBERTa GoEmotions (ONNX, runs locally)"
