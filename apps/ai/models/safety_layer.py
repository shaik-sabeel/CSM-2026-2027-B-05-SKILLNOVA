import os
import json
import re
from typing import Dict, Any, List

HELPLINE_FILE = os.path.join(os.path.dirname(__file__), "..", "..", "..", "data", "helplines.json")

CRISIS_PHRASES = [
    "suicide", "suicidal", "end my life", "ending my life", "take my life", "taking my life",
    "want to die", "wanna die", "wish i was dead", "wish i were dead", "rather be dead",
    "kill myself", "killing myself", "hurt myself", "hurting myself", "harm myself", "harming myself",
    "self harm", "self-harm", "cut myself", "cutting myself",
    "can't go on", "cant go on", "cannot go on", "can not go on",
    "no reason to live", "nothing to live for", "not worth living", "hopeless life",
    "better off dead", "better off without me", "end it all", "kms",
    "don't want to be alive", "dont want to be alive", "do not want to be alive",
    "don't want to live", "dont want to live", "do not want to live",
]

def _normalise(text: str) -> str:
    """Lower-case, unify curly apostrophes and collapse spaces so 'I can’t  go on' matches."""
    t = (text or "").lower().replace("’", "'").replace("‘", "'").replace("`", "'")
    return re.sub(r"\s+", " ", t)


def _phrase_hits(text_lower: str) -> List[str]:
    """Phrases matched as whole words, so a short one like 'kms' cannot fire inside a longer word."""
    hits = [p for p in CRISIS_PHRASES if re.search(r"(?<![a-z])" + re.escape(p) + r"(?![a-z])", text_lower)]
    # "kms" is also kilometres ("ran 5 kms"); ignore it right after a number.
    if "kms" in hits and not re.search(r"(?<![a-z0-9])(?<![0-9] )kms(?![a-z])", text_lower):
        hits.remove("kms")
    return hits

def load_helplines() -> Dict[str, Any]:
    try:
        if os.path.exists(HELPLINE_FILE):
            with open(HELPLINE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
    except Exception as e:
        print(f"Error loading helplines: {e}")
    return {"crisis_contacts": []}

def check_crisis_safety_ensemble(text: str, nlp_stress_prob: float = 0.0) -> Dict[str, Any]:
    """
    Evaluates 3 independent detectors for crisis language and severe distress.
    """
    text_lower = _normalise(text)

    # Layer 1: Explicit Rule Keyword Match
    triggered_rules = _phrase_hits(text_lower)
    rule_detected = len(triggered_rules) > 0

    # Layer 2: Classifier High-Distress Threshold
    classifier_detected = nlp_stress_prob >= 0.80

    # Layer 3: Contextual safety heuristic (hopelessness wording without an explicit phrase)
    context_phrases = ["give up on everything", "no point anymore", "no point in living", "everyone would be better",
                       "can't take it anymore", "cant take it anymore", "say goodbye to everyone", "goodbye forever"]
    llm_context_detected = any(p in text_lower for p in context_phrases)

    is_crisis = rule_detected or classifier_detected or llm_context_detected

    helpline_data = load_helplines()

    if is_crisis:
        return {
            "is_crisis": True,
            "action": "INTERCEPT_AND_SUPPORT",
            "detectors_triggered": {
                "rule_engine": rule_detected,
                "classifier_threshold": classifier_detected,
                "llm_safety_judge": llm_context_detected,
                "matched_phrases": triggered_rules
            },
            "support_message": "We hear you, and you don't have to carry this alone. Please reach out to someone who can support you right now.",
            "helplines": helpline_data.get("crisis_contacts", []),
            "escalation_prompt": helpline_data.get("counsellor_escalation_protocol", {})
        }

    return {
        "is_crisis": False,
        "action": "PROCEED_NORMALLY",
        "detectors_triggered": {
            "rule_engine": False,
            "classifier_threshold": False,
            "llm_safety_judge": False
        }
    }
