"""PHQ-9 / GAD-7 scoring and the item-9 safety rule."""
import pytest
from fastapi.testclient import TestClient

import main
from models.wellbeing_analyzer import calculate_wellbeing_index, score_gad7, score_phq9

client = TestClient(main.app)


@pytest.mark.parametrize("total,level", [(0, "Minimal"), (4, "Minimal"), (5, "Mild"), (10, "Moderate"), (15, "Moderately severe"), (20, "Severe"), (27, "Severe")])
def test_phq9_bands_match_the_published_cut_offs(total, level):
    answers = [3] * (total // 3) + ([total % 3] if total % 3 else [])
    answers += [0] * (9 - len(answers))
    assert score_phq9(answers)["level"] == level


@pytest.mark.parametrize("total,level", [(4, "Minimal"), (5, "Mild"), (10, "Moderate"), (15, "Severe")])
def test_gad7_bands(total, level):
    answers = [3] * (total // 3) + ([total % 3] if total % 3 else [])
    answers += [0] * (7 - len(answers))
    assert score_gad7(answers)["level"] == level


def test_wording_describes_symptoms_not_a_diagnosis():
    assert score_phq9([2] * 9)["severity"] == "Moderately severe depressive symptoms"
    assert "anxiety symptoms" in score_gad7([1] * 7)["severity"]


def test_follow_up_advised_from_10():
    assert score_phq9([1] * 8 + [0])["follow_up_advised"] is False  # 8, item 9 "not at all"
    assert score_phq9([1] * 8 + [1])["follow_up_advised"] is True  # item 9 positive, even at 9 points
    assert score_phq9([2, 1, 1, 1, 1, 1, 1, 1, 1])["follow_up_advised"] is True  # 10
    assert score_gad7([2, 2, 2, 2, 2, 0, 0])["follow_up_advised"] is True


def test_item9_always_triggers_the_crisis_response():
    r = calculate_wellbeing_index(phq9_scores=[0, 0, 0, 0, 0, 0, 0, 0, 1], mood_rating=5)
    assert r["is_crisis"] is True and r["band"] == "Red"
    assert r["safety_eval"]["helplines"]
    assert r["safety_eval"]["detectors_triggered"]["phq9_item9"] is True


def test_only_answered_questionnaires_count():
    r = client.post("/ai/wellbeing/analyze", json={"gad7_scores": [0] * 7, "mood_rating": 5}).json()
    assert r["assessment"] is None
    assert r["dashboard"]["charts"]["dimensions"] == []
    assert r["dashboard"]["charts"]["emotions"] == []
    assert r["band"] == "Green"
