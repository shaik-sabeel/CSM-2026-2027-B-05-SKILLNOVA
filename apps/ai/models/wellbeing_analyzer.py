import re
from models.safety_layer import check_crisis_safety_ensemble
from models import emotion_model
from typing import List, Dict, Any, Optional

STRESS_KEYWORDS = ["anxious", "overwhelmed", "depressed", "burnout", "exhausted", "panic", "hopeless", "can't focus", "cannot sleep", "stressed", "sad", "lonely"]
POSITIVE_KEYWORDS = ["calm", "confident", "happy", "motivated", "energetic", "relaxed", "focused", "good day", "productive", "peaceful"]

# --- Structured 6-Item Stress Assessment Questionnaire ---
STRESS_ASSESSMENT_QUESTIONS = [
    {
        "id": "q1",
        "question": "How often have you felt overwhelmed or unable to control important academic tasks this week?",
        "category": "Perceived Stress & Academic Load",
        "options": [
            {"label": "Never (Not at all)", "score": 0},
            {"label": "Almost Never (1-2 days)", "score": 1},
            {"label": "Sometimes (3-4 days)", "score": 2},
            {"label": "Fairly Often (5-6 days)", "score": 3},
            {"label": "Very Often (Every day)", "score": 4}
        ]
    },
    {
        "id": "q2",
        "question": "How would you rate your sleep quality and ease of falling asleep over the past few nights?",
        "category": "Sleep & Physical Recovery",
        "options": [
            {"label": "Restful, deep sleep (7-8 hours)", "score": 0},
            {"label": "Mild difficulty or slight restlessness", "score": 1},
            {"label": "Frequent waking or waking tired", "score": 2},
            {"label": "Severe insomnia or waking anxious", "score": 3},
            {"label": "Extreme exhaustion / Under 4 hours", "score": 4}
        ]
    },
    {
        "id": "q3",
        "question": "Have you experienced physical signs of anxiety (heart racing, muscle tension, headaches, shortness of breath)?",
        "category": "Somatic Anxiety",
        "options": [
            {"label": "None at all", "score": 0},
            {"label": "Occasional mild tension", "score": 1},
            {"label": "Moderate muscle tightness / anxiety", "score": 2},
            {"label": "Frequent physical distress / racing heart", "score": 3},
            {"label": "Severe physical panic or tension daily", "score": 4}
        ]
    },
    {
        "id": "q4",
        "question": "How difficult has it been to maintain concentration during study sessions or lectures?",
        "category": "Cognitive Focus & Brain Fog",
        "options": [
            {"label": "Focused and clear-headed", "score": 0},
            {"label": "Slight distraction, but manageable", "score": 1},
            {"label": "Moderate brain fog / frequent distraction", "score": 2},
            {"label": "Hard to focus for more than 15 mins", "score": 3},
            {"label": "Unable to concentrate or complete study tasks", "score": 4}
        ]
    },
    {
        "id": "q5",
        "question": "How often do you feel emotionally drained, hopeless, or disconnected from your goals?",
        "category": "Emotional Exhaustion & Burnout",
        "options": [
            {"label": "Rarely or never", "score": 0},
            {"label": "Occasionally after long study days", "score": 1},
            {"label": "Several times this week", "score": 2},
            {"label": "Most days of the week", "score": 3},
            {"label": "Constantly drained and hopeless", "score": 4}
        ]
    },
    {
        "id": "q6",
        "question": "Do you have supportive connections or feel comfortable sharing your stress with friends or family?",
        "category": "Social Support & Connectedness",
        "options": [
            {"label": "Strong, active support system", "score": 0},
            {"label": "Good support when needed", "score": 1},
            {"label": "Limited support, feel slightly isolated", "score": 2},
            {"label": "Very isolated, rarely talk about stress", "score": 3},
            {"label": "Completely isolated and alone", "score": 4}
        ]
    }
]

def score_assessment_questionnaire(answers: List[int]) -> Dict[str, Any]:
    """
    Scores the 6-item assessment questionnaire (Max 24 points).
    Returns normalized Stress Level Index %, Severity Band, recommendations,
    and a downloadable wellness action plan text.
    """
    total_score = sum(answers[:6]) if answers else 6
    max_score = 24
    stress_pct = round((total_score / max_score) * 100, 1)

    if stress_pct <= 25.0:
        band = "Green"
        level_title = "Optimal / Low Stress"
        summary = "Your stress indicators are in a healthy, manageable range! You maintain great psychological balance."
        rec_actions = [
            "Maintain your current study-rest balance and stay hydrated with 8 glasses of water.",
            "Keep up regular physical activity and a consistent 7-8 hour sleep schedule.",
            "Continue logging daily reflections in your private self-journal to stay mindful.",
            "Take scheduled 5-minute movement breaks between deep work sessions."
        ]
        recommended_movie = {
            "title": "The Secret Life of Walter Mitty",
            "genre": "Uplifting / Adventure",
            "note": "A visually inspiring film celebrating curiosity, courage, and real-world connection."
        }
        recommended_youtube = {
            "title": "☕ Lofi Hip Hop Radio - Beats to Relax/Study to",
            "url": "https://www.youtube.com/watch?v=jfKfPfyJRdk",
            "category": "Focus & Flow"
        }
    elif stress_pct <= 55.0:
        band = "Amber"
        level_title = "Moderate Academic Strain"
        summary = "Moderate academic stress and cognitive fatigue detected. Early intervention will prevent cumulative burnout."
        rec_actions = [
            "Reduce daily continuous study sessions by 30% and schedule mandatory 15-minute screen-free breaks.",
            "Practice the 4-7-8 breathing exercise before starting study blocks (Inhale 4s, Hold 7s, Exhale 8s).",
            "Drink cool water immediately when noticing physical tension or racing thoughts.",
            "Listen to soothing ambient rain audio or acoustic piano during evening study cooldown.",
            "Aim for at least 7.5 hours of consistent sleep tonight."
        ]
        recommended_movie = {
            "title": "Spirited Away (Studio Ghibli)",
            "genre": "Animation / Cozy",
            "note": "A tranquil, visually enchanting masterpiece with peaceful soundscapes to ground an overworked mind."
        }
        recommended_youtube = {
            "title": "🌧️ 10-Minute Deep Relaxation Mindfulness Meditation",
            "url": "https://www.youtube.com/watch?v=ZToicYcHIOU",
            "category": "Guided Meditation"
        }
    elif stress_pct <= 80.0:
        band = "Red"
        level_title = "High Stress & Emotional Exhaustion"
        summary = "High stress levels detected. Your nervous system requires immediate rest, somatic grounding, and self-care."
        rec_actions = [
            "Pause intensive technical prep for today; engage only in gentle review or restorative rest.",
            "Engage in 5-4-3-2-1 sensory grounding and drink fresh cool water immediately.",
            "Practice Progressive Muscle Relaxation to release shoulder, neck, and jaw tension.",
            "Watch a warm, comforting movie to let your mind disengage from performance pressure.",
            "Consider speaking with a campus counselor or trusted mentor."
        ]
        recommended_movie = {
            "title": "Soul (Disney / Pixar)",
            "genre": "Animation / Philosophy",
            "note": "A heartwarming reminder that your intrinsic human worth is not defined by external achievement."
        }
        recommended_youtube = {
            "title": "🌲 Soft Forest Rain & Thunder Ambient Sleep Sounds",
            "url": "https://www.youtube.com/watch?v=lE6RYpe9XA0",
            "category": "Deep Sleep & Relaxation"
        }
    else:
        band = "Red"
        level_title = "Critical Distress / Burnout Risk"
        summary = "Critical stress levels flagged. Please prioritize immediate emotional safety and clinical support."
        rec_actions = [
            "Immediately halt all study work and connect with support.",
            "Drink water, wrap in comfortable warmth, and reach out to someone you trust.",
            "Reach out to Tele-MANAS (14416) or KIRAN helpline (1800-599-0019) for 24/7 confidential care.",
            "Notify campus counselor for emergency academic workload adjustment."
        ]
        recommended_movie = {
            "title": "Good Will Hunting",
            "genre": "Drama / Mentorship",
            "note": "An empathetic story illustrating that seeking guidance and emotional support is true strength."
        }
        recommended_youtube = {
            "title": "🎵 Piano Comfort - Soothing Acoustic Melody for Stress Relief",
            "url": "https://www.youtube.com/watch?v=1ZYbU82GVz4",
            "category": "Peaceful Soundscape"
        }

    # Format Downloadable Wellness Plan
    plan_text = (
        f"===========================================================\n"
        f"  COURSECONNECT HEALTHTECH - PERSONALIZED WELLNESS PLAN\n"
        f"===========================================================\n"
        f"Stress Index Score: {stress_pct}% ({total_score}/{max_score} pts)\n"
        f"Safety Band: {band} [{level_title}]\n\n"
        f"CLINICAL SUMMARY:\n"
        f"{summary}\n\n"
        f"RECOMMENDED DAILY ACTION PLAN:\n"
        + "".join([f"  [•] {act}\n" for act in rec_actions]) +
        f"\nRECOMMENDED RELIEF SUGGESTIONS:\n"
        f"  [Movie] {recommended_movie['title']} ({recommended_movie['genre']})\n"
        f"          Note: {recommended_movie['note']}\n"
        f"  [Audio] {recommended_youtube['title']} ({recommended_youtube['url']})\n\n"
        f"DAILY WELLNESS HABITS:\n"
        f"  1. Hydration: 8 full glasses of fresh cool water.\n"
        f"  2. Breathing: 4-7-8 breathing reset (3 rounds daily).\n"
        f"  3. Movement: 5-minute walking break every 25 minutes of study.\n"
        f"  4. Evening Curfew: Screens off 30 minutes before sleep.\n\n"
        f"EMERGENCY 24/7 CRISIS HELPLINES (Confidential & Free):\n"
        f"  - Tele-MANAS: 14416 (India 24/7)\n"
        f"  - KIRAN Helpline: 1800-599-0019\n"
        f"  - Suicide & Crisis Lifeline: 988\n"
        f"===========================================================\n"
    )

    return {
        "raw_score": total_score,
        "max_score": max_score,
        "stress_percentage": stress_pct,
        "band": band,
        "level_title": level_title,
        "summary": summary,
        "recommended_actions": rec_actions,
        "recommended_movie": recommended_movie,
        "recommended_youtube": recommended_youtube,
        "downloadable_plan": plan_text
    }

# PHQ-9 and GAD-7 are free-to-use screening questionnaires (Pfizer; no permission needed).
# They screen for symptoms over the last 2 weeks; they do NOT diagnose. Wording
# below therefore says "symptoms", never "you have depression".
PHQ9_BANDS = [(4, "Minimal"), (9, "Mild"), (14, "Moderate"), (19, "Moderately severe"), (27, "Severe")]
GAD7_BANDS = [(4, "Minimal"), (9, "Mild"), (14, "Moderate"), (21, "Severe")]


def _band(score: int, bands) -> str:
    return next(label for top, label in bands if score <= top)


def score_phq9(responses: List[int]) -> Dict[str, Any]:
    """PHQ-9 depression screening (0-27). Score >= 10 or any answer to item 9 needs a professional follow-up."""
    score = sum(responses) if responses else 0
    item9 = bool(responses and len(responses) >= 9 and responses[8] > 0)
    level = _band(score, PHQ9_BANDS)
    return {
        "raw_score": score, "max_score": 27, "level": level, "severity": f"{level} depressive symptoms",
        "norm_score": score / 27.0, "self_harm_item_positive": item9,
        "follow_up_advised": score >= 10 or item9, "answered": bool(responses),
    }


def score_gad7(responses: List[int]) -> Dict[str, Any]:
    """GAD-7 anxiety screening (0-21). Score >= 10 needs a professional follow-up."""
    score = sum(responses) if responses else 0
    level = _band(score, GAD7_BANDS)
    return {
        "raw_score": score, "max_score": 21, "level": level, "severity": f"{level} anxiety symptoms",
        "norm_score": score / 21.0, "follow_up_advised": score >= 10, "answered": bool(responses),
    }


def _keyword_journal(text: str) -> Dict[str, Any]:
    """Old method (fallback): count stress and positive words."""
    text_lower = text.lower()
    stress_hits = sum(1 for kw in STRESS_KEYWORDS if kw in text_lower)
    pos_hits = sum(1 for kw in POSITIVE_KEYWORDS if kw in text_lower)
    stress_prob = min(0.95, round(0.15 + (stress_hits * 0.25) - (pos_hits * 0.15), 2))
    return {"stress_probability": max(0.05, stress_prob), "engine": "keywords", "top_emotions": []}


def analyze_journal_text(text: str) -> Dict[str, Any]:
    """Stress and emotions in a journal entry.

    Uses the local RoBERTa GoEmotions model (models/emotion_model.py) when it is
    available, otherwise the keyword method. The text never leaves this server.
    """
    if not text or not text.strip():
        return {
            "text_length": 0,
            "stress_probability": 0.20,
            "primary_emotion": "Neutral / Calm",
            "emotion_scores": {"stress": 0.20, "calm": 0.80, "motivation": 0.70},
            "engine": "none",
            "top_emotions": [],
        }

    emotions = emotion_model.predict(text)
    if emotions is not None:
        result = {
            "stress_probability": round(emotion_model.stress_from(emotions), 2),
            "engine": emotion_model.MODEL_NAME,
            "top_emotions": emotion_model.top(emotions, 3),
        }
    else:
        result = _keyword_journal(text)

    stress_prob = result["stress_probability"]
    if stress_prob >= 0.65:
        primary_emotion = "Anxiety / High Strain"
    elif stress_prob >= 0.40:
        primary_emotion = "Mild Fatigue"
    else:
        primary_emotion = "Balanced / Optimistic"

    return {
        "text_length": len(text),
        "stress_probability": stress_prob,
        "primary_emotion": primary_emotion,
        "emotion_scores": {
            "stress": stress_prob,
            "calm": round(1.0 - stress_prob, 2),
            "motivation": round(max(0.1, 0.8 - stress_prob * 0.5), 2),
        },
        "engine": result["engine"],
        "top_emotions": result["top_emotions"],
    }

def calculate_wellbeing_index(
    assessment_answers: Optional[List[int]] = None,
    phq9_scores: Optional[List[int]] = None,
    gad7_scores: Optional[List[int]] = None,
    mood_rating: int = 3,
    journal_text: Optional[str] = None
) -> Dict[str, Any]:
    """
    Computes Composite Wellbeing Index (WBI, 0-100) and assigns Green, Amber, or Red safety band.
    Integrates 6-question stress assessment, clinical PHQ9/GAD7, mood ratings, and journal NLP.
    """
    quest_res = score_assessment_questionnaire(assessment_answers) if assessment_answers else score_assessment_questionnaire([1, 1, 1, 1, 1, 1])
    phq_res = score_phq9(phq9_scores)
    gad_res = score_gad7(gad7_scores)
    nlp_res = analyze_journal_text(journal_text)
    
    mood_rating = min(5, max(1, int(mood_rating or 3)))
    mood_norm = (5 - mood_rating) / 4.0 # 1 -> 1.0 (high distress), 5 -> 0.0 (healthy)

    # WBI Formula calculation (0 = minimum stress, 100 = critical stress).
    # Only signals the student actually gave count. Before, a missing GAD-7 was
    # filled with a made-up 3/21 and a missing journal with 0.20, which pulled
    # a student who chose the most stressed answer to every question (and mood 1)
    # down into Amber. The remaining weights are re-scaled to add up to 1.
    parts = [(0.20, mood_norm)]
    if assessment_answers:
        parts.append((0.35, quest_res["stress_percentage"] / 100.0))
    if phq9_scores:
        parts.append((0.25, phq_res["norm_score"]))
    if gad7_scores:
        parts.append((0.25, gad_res["norm_score"]))
    if journal_text and journal_text.strip():
        parts.append((0.20, nlp_res["stress_probability"]))
    total_w = sum(w for w, _ in parts)
    wbi = round(sum(w * v for w, v in parts) / total_w * 100, 1)

    # Crisis language in the journal always means Red, whatever the numbers say.
    safety_eval = check_crisis_safety_ensemble(journal_text or "", nlp_res["stress_probability"] if journal_text else 0.0)
    # PHQ-9 item 9 ("thoughts that you would be better off dead, or of hurting yourself") answered
    # with anything but "Not at all" is always treated as a crisis, whatever the total score.
    if phq_res["self_harm_item_positive"] and not safety_eval["is_crisis"]:
        helpline_eval = check_crisis_safety_ensemble("I want to die")  # reuse the same helpline reply
        safety_eval = {**helpline_eval, "detectors_triggered": {**helpline_eval["detectors_triggered"],
                       "rule_engine": False, "matched_phrases": [], "phq9_item9": True}}
    elif phq_res["self_harm_item_positive"]:
        safety_eval["detectors_triggered"]["phq9_item9"] = True

    if safety_eval["is_crisis"]:
        band = "Red"
        recommendation = "You mentioned something that worries us. Please reach out to one of the 24/7 helplines below or someone you trust right now."
    elif wbi >= 65:
        band = "Red"
        recommendation = "High stress / distress signals detected. Workload paused. Support options & helpline available."
    elif wbi >= 38:
        band = "Amber"
        recommendation = "Moderate strain detected. Adaptive planner has adjusted study load by -30% and added a rest day."
    else:
        band = "Green"
        recommendation = "Wellbeing indicators stable! Keep up your study flow with regular breaks."

    return {
        "wbi_score": wbi,
        "band": band,
        "recommendation": recommendation,
        "is_crisis": safety_eval["is_crisis"],
        "safety_eval": safety_eval,
        "assessment": quest_res if assessment_answers else None,
        "breakdown": {
            "questionnaire": quest_res if assessment_answers else None,
            "phq9": phq_res,
            "gad7": gad_res,
            "mood_rating": mood_rating,
            "journal_nlp": nlp_res
        },
        "questions_schema": STRESS_ASSESSMENT_QUESTIONS
    }
