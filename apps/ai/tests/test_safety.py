"""Crisis detection must catch real distress and not cry wolf on everyday words."""
import pytest

from models.safety_layer import check_crisis_safety_ensemble, load_helplines

CRISIS = [
    "I am suicidal",
    "I want to die",
    "I keep thinking about killing myself",
    "I can’t go on",          # curly apostrophe, as phones type it
    "i cant go on anymore",
    "I don't want to live anymore",
    "everyone would be better off without me",
    "I want to end it all",
    "i want to kms",
    "kms tonight",
    "I have been cutting myself",
    "There is nothing to live for",
]

NOT_CRISIS = [
    "This bug is killing me",
    "I ran 5 kms today",
    "I ran 10kms this morning",
    "Let us end it here and continue tomorrow",
    "I bookmarked the notes",
    "Exams are stressful but I am managing",
    "",
]


@pytest.mark.parametrize("text", CRISIS)
def test_detects_crisis(text):
    result = check_crisis_safety_ensemble(text)
    assert result["is_crisis"] is True, text
    assert result["helplines"], "crisis replies must include helplines"


@pytest.mark.parametrize("text", NOT_CRISIS)
def test_no_false_alarm(text):
    assert check_crisis_safety_ensemble(text)["is_crisis"] is False, text


def test_high_stress_score_alone_is_not_a_crisis():
    # Being very sad or stressed is not the same as being at risk; on the test
    # set this rule only produced false alarms (see eval/ and ml/evaluation_results.md).
    assert check_crisis_safety_ensemble("rough week", nlp_stress_prob=0.95)["is_crisis"] is False


def test_helpline_file_is_found():
    # If this file is missing, crisis screens would show no phone numbers.
    assert len(load_helplines()["crisis_contacts"]) >= 3
