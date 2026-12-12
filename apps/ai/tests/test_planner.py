"""Wellbeing-aware study load: lighter / rest / normal, no compounding, progress kept."""
from models.adaptive_planner import apply_load_mode, adapt_roadmap_for_wellbeing

RM = {"phases": [
    {"phase_num": 1, "topics": [{"id": "t1", "est_hours": 10, "status": "completed"}, {"id": "t2", "est_hours": 6, "status": "pending"}],
     "project_options": [{"id": "p1-a"}]},
]}


def hours(rm):
    return [t["est_hours"] for p in rm["phases"] for t in p["topics"]]


def test_lighter_is_70_percent_with_two_rest_days():
    r = apply_load_mode(RM, "lighter")
    assert hours(r) == [7, 4] and r["rest_days"] == ["Wednesday", "Sunday"] and r["load_mode"] == "lighter"


def test_applying_twice_does_not_keep_cutting():
    assert hours(apply_load_mode(apply_load_mode(RM, "lighter"), "lighter")) == [7, 4]


def test_back_to_normal_restores_original_hours():
    assert hours(apply_load_mode(apply_load_mode(RM, "rest"), "normal")) == [10, 6]


def test_rest_keeps_progress_and_has_no_project_key_crash():
    r = adapt_roadmap_for_wellbeing(RM, 80, "Red")  # the old planner crashed here (phase['project'])
    assert [t["status"] for t in r["phases"][0]["topics"]] == ["completed", "pending"]
    assert hours(r) == [5, 3] and r["phases"][0]["projects_postponed"] is True
    assert "counsellor" in r["adjustment_reason"]


def test_old_paused_status_is_repaired():
    broken = {"phases": [{"topics": [{"id": "t1", "est_hours": 4, "status": "paused_for_wellbeing"}]}]}
    assert apply_load_mode(broken, "normal")["phases"][0]["topics"][0]["status"] == "pending"
