"""Wellbeing, burnout, quiz, tutor and interview scoring."""
from models.burnout_predictor import predict_burnout_risk
from models.interview_engine import evaluate_interview_response_rag
from models.quiz_generator import generate_dynamic_quiz
from models.rag_tutor import generate_tutor_response
from models.wellbeing_analyzer import calculate_wellbeing_index


# --- Wellbeing index -------------------------------------------------------

def test_most_stressed_answers_are_red():
    r = calculate_wellbeing_index(assessment_answers=[4] * 6, mood_rating=1)
    assert r["band"] == "Red"
    assert r["wbi_score"] == 100.0


def test_middle_answers_are_amber():
    assert calculate_wellbeing_index(assessment_answers=[2] * 6, mood_rating=3)["band"] == "Amber"


def test_calm_student_is_green():
    r = calculate_wellbeing_index(assessment_answers=[0] * 6, mood_rating=5, journal_text="calm and productive day")
    assert r["band"] == "Green"


def test_crisis_journal_forces_red_even_with_calm_answers():
    r = calculate_wellbeing_index(assessment_answers=[0] * 6, mood_rating=5, journal_text="I want to die")
    assert r["band"] == "Red"
    assert r["is_crisis"] is True
    assert r["safety_eval"]["helplines"]


def test_mood_out_of_range_is_clamped():
    assert 0 <= calculate_wellbeing_index(assessment_answers=[1] * 6, mood_rating=99)["wbi_score"] <= 100


# --- Burnout ---------------------------------------------------------------

def test_no_history_is_zero():
    assert predict_burnout_risk([], [])["burnout_score"] == 0.0


def test_good_mood_and_sleep_is_low():
    assert predict_burnout_risk([5, 5, 5], [8, 8, 8])["burnout_score"] == 0.0


def test_falling_mood_and_short_sleep_raise_risk():
    r = predict_burnout_risk([4, 2, 1], [5, 4, 4])
    assert r["burnout_score"] >= 38
    assert r["is_declining_trend"] is True


def test_burnout_never_exceeds_100():
    assert predict_burnout_risk([1] * 10, [0] * 10, streak_breaks=50, journal_sentiment_drops=50)["burnout_score"] <= 100


# --- Quiz ------------------------------------------------------------------

def test_quiz_answer_index_points_to_correct_option():
    for _ in range(20):
        for q in generate_dynamic_quiz("python")["questions"]:
            assert 0 <= q["answer"] < len(q["options"])
    # The bank stores the right answer first; after shuffling it must not always be A.
    positions = {q["answer"] for _ in range(30) for q in generate_dynamic_quiz("python")["questions"]}
    assert len(positions) > 1


def test_correct_option_text_is_kept():
    q = generate_dynamic_quiz("sql")["questions"][0]
    assert q["options"][q["answer"]] == "HAVING"


# --- Tutor -----------------------------------------------------------------

def test_tutor_answers_known_topic_with_citations():
    r = generate_tutor_response("explain binary search")
    assert r["grounded"] is True
    assert "Binary" in r["top_topic"]
    assert r["citations"]


def test_tutor_admits_unknown_topic():
    r = generate_tutor_response("how do I bake a chocolate cake")
    assert r["grounded"] is False
    assert r["citations"] == []


# --- Interview -------------------------------------------------------------

def test_one_word_answer_scores_low():
    assert evaluate_interview_response_rag("Explain hashing", "banana")["overall_score"] < 10


def test_detailed_star_answer_scores_well():
    answer = ("In my team project the goal was to cut latency for our users, so I implemented caching with "
              "redis and refactored the queries. As a result we reduced response time by 40 percent and "
              "improved user satisfaction across the whole product team.")
    assert evaluate_interview_response_rag("Tell me about a project", answer, duration_sec=20)["overall_score"] >= 70
