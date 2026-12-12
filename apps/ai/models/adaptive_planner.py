"""
Wellbeing-aware study load (the project's core idea): when a student is under
strain, their roadmap gets lighter, and it can always go back to normal.

Modes (chosen from the latest wellbeing band, or by the student):
  normal  - the original plan
  lighter - Amber: every topic's hours x 0.7, two rest days a week
  rest    - Red:   hours x 0.5, three rest days a week, projects postponed

Rules:
  - Hours are always computed from each topic's ORIGINAL hours (base_hours),
    so applying a mode twice does not keep cutting.
  - Progress is never touched: completed topics stay completed.
  - The student sees why the plan changed and can undo it.
"""
from __future__ import annotations

import copy
from datetime import datetime, timezone
from typing import Any, Dict

MODES = {
    "normal": {"factor": 1.0, "rest_days": [], "reason": "Your plan is at its normal pace."},
    "lighter": {"factor": 0.7, "rest_days": ["Wednesday", "Sunday"],
                "reason": "Your recent check-ins show moderate stress (Amber), so this plan is 30% lighter with two rest days a week."},
    "rest": {"factor": 0.5, "rest_days": ["Tuesday", "Thursday", "Sunday"],
             "reason": "Your recent check-ins show high stress (Red), so this plan is at half pace with three rest days a week and projects are postponed. Please also talk to someone you trust or a counsellor."},
}
BAND_TO_MODE = {"Green": "normal", "Amber": "lighter", "Red": "rest"}


def mode_for_band(band: str) -> str:
    return BAND_TO_MODE.get(band, "normal")


def apply_load_mode(roadmap: Dict[str, Any], mode: str, band: str | None = None) -> Dict[str, Any]:
    if mode not in MODES:
        raise ValueError(f"unknown mode {mode}")
    cfg = MODES[mode]
    out = copy.deepcopy(roadmap)
    total = 0
    for phase in out.get("phases", []):
        for t in phase.get("topics", []):
            base = t.get("base_hours", t.get("est_hours", 5))
            t["base_hours"] = base
            t["est_hours"] = base if mode == "normal" else max(1, round(base * cfg["factor"]))
            total += t["est_hours"]
            # Undo the old planner's damage: it marked every topic as paused.
            if t.get("status") == "paused_for_wellbeing":
                t["status"] = "pending"
        phase["projects_postponed"] = mode == "rest"
        phase.pop("rest_day_scheduled", None)
    out["load_mode"] = mode
    out["rest_days"] = cfg["rest_days"]
    out["wellbeing_adjusted"] = mode != "normal"
    out["adjustment_reason"] = cfg["reason"] if mode != "normal" else None
    out["total_course_hours"] = total
    out["load_changed_at"] = datetime.now(timezone.utc).isoformat()
    if band:
        out["wbi_band"] = band
    return out


def adapt_roadmap_for_wellbeing(roadmap: Dict[str, Any], wbi_score: float, wbi_band: str) -> Dict[str, Any]:
    """Older entry point: band -> mode."""
    out = apply_load_mode(roadmap, mode_for_band(wbi_band), wbi_band)
    out["wbi_score"] = wbi_score
    return out
