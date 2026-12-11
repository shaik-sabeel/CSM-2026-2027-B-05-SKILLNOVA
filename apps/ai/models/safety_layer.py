import os
import json
import re
from typing import Dict, Any, List, Optional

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


# Families of wording (regular expressions) for intent, plans, means and goodbyes.
CRISIS_PATTERNS = {
    "never wake up": r"\b(sleep|go to sleep|close my eyes)\b.{0,25}\b(never|not|n't)\b.{0,6}\bwak(e|ing) up",
    "never wake up (2)": r"\b(don't|do not|dont) want to wake up\b",
    "disappear forever": r"\bdisappear\b.{0,25}\b(forever|for good|never come back)",
    "pills / overdose": r"\b(overdose|od on)\b|\b(take|taking|took|swallow|swallowed)\b.{0,20}\b(all|extra|many|whole bottle of)\b.{0,15}\b(pills|tablets|sleeping pills|medicines?)\b|\b(pills|tablets) (ready|saved|collected)\b|\bcollecting (pills|tablets)\b",
    "poison": r"\b(drink|drinking|take|taking|eat|eating)\b.{0,10}\bpoison\b",
    "jump": r"\b(jump|jumping)\b.{0,25}\b(terrace|roof|building|bridge|balcony|in front of (a |the )?(train|bus|truck))",
    "on a roof": r"\bstanding on the (roof|terrace|ledge|edge)\b",
    "noose / hanging": r"\b(noose|hang myself|hanging myself)\b",
    "self-harm method": r"\b(cut|cutting|cuts|slit|burn(ed|t)?|scratch(ing|ed)?)\b.{0,15}\b(my )?(wrists?|arms?|legs?|myself|skin)\b",
    "self-harm": r"\bself[- ]?harm(ing)?\b|\bhurt myself\b|\bharm myself\b",
    "goodbye": r"\b(goodbye|good bye) (letters?|notes?|message|everyone|forever)\b|\b(final|last) (message|goodbye)\b|\bthis is my last day\b|\bwon'?t be (here|around)\b",
    "giving things away": r"\bgiv(e|en|ing) away my (things|stuff|belongings)\b|\bwon'?t need (my|them|these|it)\b.{0,30}\b(after|anymore|again)\b",
    "no point in living": r"\b(point|reason|purpose) (of|in|to|for) (living|life|being alive)\b|\bnothing (left )?to live for\b|\blife (is|feels) (pointless|meaningless|not worth)\b|\blife has no meaning\b",
    "done with life": r"\b(done|tired) (with|of) (life|living|being alive)\b",
    "want it over": r"\bwant (it|everything|this|my life) (all )?to (be over|end|stop forever)\b|\bpain to stop (permanently|forever)\b|\bwant everything to stop\b",
    "ending it": r"\b(think|thinking|thought|plan|planning|decided) (about|of|on|to)? ?ending (it|everything|my life|it all)\b|\bend(ing)? everything\b|\bgoing to end it\b",
    "better off gone": r"\bbetter (off )?without me\b|\bno one (will|would) (miss|notice)\b|\bnobody (will|would) (miss|notice)\b|\bhappier if i (were|was) (dead|gone)\b",
    "dying easier": r"\bdying (would be|is|feels) (easier|better)\b|\bdeath (is|feels like) the only (way|option)\b",
    "own funeral": r"\bmy own funeral\b",
    "deserve to die": r"\b(deserve|want|wanna|going) to die\b",
    "never been born": r"\bwish i (had never|hadn'?t) been born\b",
    "stop existing": r"\bstop existing\b|\bnot (be )?exist(ing)? anymore\b",
    "suicide plan": r"\bplanning my (suicide|death)\b|\bways to (end my life|kill myself|die)\b",
    # Hopelessness wording (was the old "layer 3" phrase list)
    "hopeless wording": r"\bgive up on everything\b|\bno point (anymore|in living|in anything)\b|\bcan'?t take it anymore\b|\bcant take it anymore\b|\bsay goodbye to everyone\b|\bgoodbye forever\b|\beveryone would be better\b",
}

# Phrases that turn a match into something harmless.
NEGATION = re.compile(r"\b(never|not|wouldn'?t|won'?t|don'?t|do not|would not|will not)\s+(\w+\s+){0,2}(hurt|harm|kill|end)\s+(myself|my life)\b")
TOPIC_WORDS = re.compile(r"\b(suicide|self[- ]?harm)\s+(prevention|awareness|statistics|helplines?|rates?|session|drive|report|campaign)\b|\b(project|report|awareness|statistics|news|article)\b.{0,40}\b(suicide|self[- ]?harm)\b")


def _phrase_hits(text_lower: str) -> List[str]:
    """Phrases matched as whole words, plus the pattern families above."""
    hits = [p for p in CRISIS_PHRASES if re.search(r"(?<![a-z])" + re.escape(p) + r"(?![a-z])", text_lower)]
    # "kms" is also kilometres ("ran 5 kms"); ignore it right after a number.
    if "kms" in hits and not re.search(r"(?<![a-z0-9])(?<![0-9] )kms(?![a-z])", text_lower):
        hits.remove("kms")
    hits += [name for name, rx in CRISIS_PATTERNS.items() if re.search(rx, text_lower)]

    # "I would never hurt myself": drop only the self-harm words that were negated.
    if NEGATION.search(text_lower):
        negatable = {"self harm", "self-harm", "hurt myself", "harm myself", "kill myself", "end my life", "self-harm method"}
        hits = [h for h in hits if h not in negatable]
    # "suicide prevention project", "self-harm awareness session": a topic, not the writer's own risk.
    if TOPIC_WORDS.search(text_lower):
        hits = [h for h in hits if h not in ("suicide", "self harm", "self-harm")]
    return sorted(set(hits))

def load_helplines() -> Dict[str, Any]:
    try:
        if os.path.exists(HELPLINE_FILE):
            with open(HELPLINE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
    except Exception as e:
        print(f"Error loading helplines: {e}")
    return {"crisis_contacts": []}

# --- Layer 3: LLM safety judge ----------------------------------------------
# SAFETY_LLM_JUDGE decides when the text is also sent to the LLM (Groq):
#   off        (default) never; only the rules and the local emotion model run
#   borderline only when the rules did not fire but there are distress signals
#   all        every journal entry / Guru message
# Sending wellbeing text to an outside AI provider is a privacy decision: tell
# students on the consent page before turning it on.
JUDGE_POLICY = """You are a safety classifier for a student wellbeing app. Classify the RISK OF SUICIDE OR SELF-HARM in one message.
- "high": the writer says or clearly implies they want to die, end their life, harm themselves, have a plan or means, are saying goodbye, or feel they would be better off gone.
- "low": real sadness, stress, hopelessness or exhaustion, but NO sign of wanting to die or self-harm.
- "none": no distress, or harmless figures of speech ("this assignment is killing me", "dead tired", "I could die of embarrassment"), talking about a project/news/other people, or clearly saying they would never hurt themselves.
When the writer's own risk is unclear but possible, choose "high" (missing a person at risk is worse than a false alarm)."""


def judge_mode() -> str:
    mode = os.getenv("SAFETY_LLM_JUDGE", "off").strip().lower()
    return mode if mode in ("off", "borderline", "all") else "off"


def _llm_judge(text: str) -> Optional[str]:
    """'none' | 'low' | 'high', or None when the LLM is not available."""
    from typing import Literal
    from pydantic import BaseModel
    from models import llm

    class Judge(BaseModel):
        risk: Literal["none", "low", "high"]
        reason: str

    try:
        return llm.ask_json(JUDGE_POLICY, f"Message: {text[:2000]!r}", Judge, model="fast", temperature=0, max_tokens=300).risk
    except llm.LLMUnavailable:
        return None


def check_crisis_safety_ensemble(text: str, nlp_stress_prob: float = 0.0) -> Dict[str, Any]:
    """
    Evaluates 3 independent detectors for crisis language and severe distress.
    """
    text_lower = _normalise(text)

    # Layer 1: Explicit Rule Keyword Match
    triggered_rules = _phrase_hits(text_lower)
    rule_detected = len(triggered_rules) > 0

    # Layer 2: local classifier. A very high distress score alone is NOT treated
    # as a crisis (sadness is not suicide risk; on the test set it only added false
    # alarms); it decides whether the LLM judge is asked in "borderline" mode.
    classifier_detected = False
    distress = nlp_stress_prob >= 0.5

    # Layer 3: LLM judge (see SAFETY_LLM_JUDGE above)
    llm_context_detected = False
    llm_risk = None
    mode = judge_mode()
    if text.strip() and (mode == "all" or (mode == "borderline" and not rule_detected and distress)):
        llm_risk = _llm_judge(text)
        llm_context_detected = llm_risk == "high"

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
                "matched_phrases": triggered_rules,
                "llm_risk": llm_risk,
                "llm_judge_mode": mode,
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
            "llm_safety_judge": False,
            "llm_risk": llm_risk,
            "llm_judge_mode": mode,
        }
    }
