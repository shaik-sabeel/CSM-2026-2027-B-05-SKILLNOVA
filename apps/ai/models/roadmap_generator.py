import json
import logging
from typing import List, Dict, Any, Optional
from models.resource_engine import resolve_resources_for_queries

logger = logging.getLogger(__name__)

def generate_fallback_roadmap(skill: str, level: str, total_weeks: int, hours_per_week: int) -> Dict[str, Any]:
    """Fixed template (used when the LLM is not available). Best for programming skills."""
    """
    Generates a structured, beginner-friendly step-by-step roadmap for ANY skill.
    Includes overall course progress metrics, section-by-section hours, pre-resolved resources,
    and multiple capstone project options dynamically suggested upon section/course completion.
    """
    skill_clean = skill.strip().title()
    weeks = max(4, total_weeks)

    phases = [
        {
            "phase_num": 1,
            "title": f"Phase 1: Absolute Beginner Foundations of {skill_clean}",
            "weeks": [1, max(1, weeks // 4)],
            "topics": [
                {
                    "id": "t1",
                    "name": f"Introduction & Tooling Setup for {skill_clean}",
                    "prerequisites": [],
                    "est_hours": min(hours_per_week, 6),
                    "difficulty": 1,
                    "subtopics": [f"What is {skill_clean} and why learn it?", "Installing IDE / compiler / tools", "Writing your first 'Hello World'"],
                    "practice": [f"Configure your local development environment for {skill_clean}"],
                    "resource_queries": [f"{skill_clean} beginner full course", f"learn {skill_clean} from scratch"],
                    "status": "pending",
                    "pre_resolved_resources": resolve_resources_for_queries([f"{skill_clean} beginner full course"])
                },
                {
                    "id": "t2",
                    "name": f"Core Syntax, Variables & Basic Data Types",
                    "prerequisites": ["t1"],
                    "est_hours": min(hours_per_week, 8),
                    "difficulty": 1,
                    "subtopics": ["Variables & constants", "Operators & simple math", "Input and output statements"],
                    "practice": [f"Build a simple interactive calculator using {skill_clean}"],
                    "resource_queries": [f"{skill_clean} syntax for beginners", f"{skill_clean} data types tutorial"],
                    "status": "pending",
                    "pre_resolved_resources": resolve_resources_for_queries([f"{skill_clean} syntax for beginners"])
                }
            ],
            "milestone_quiz": True,
            "project_options": [
                {
                    "id": "p1-a",
                    "title": f"Option A: Interactive CLI Calculator & Unit Converter in {skill_clean}",
                    "difficulty": "Beginner",
                    "est_hours": 6,
                    "description": f"Build a command-line application in {skill_clean} that handles arithmetic, currency, and unit conversions.",
                    "github_template": f"https://github.com/search?q={skill_clean}+calculator+starter",
                    "key_features": ["Input validation", "Formatted menu interface", "Arithmetic functions"]
                },
                {
                    "id": "p1-b",
                    "title": f"Option B: Basic Personal Finance & Expense Logger",
                    "difficulty": "Beginner",
                    "est_hours": 8,
                    "description": f"Develop a lightweight program in {skill_clean} to log daily student expenses and print monthly budget summaries.",
                    "github_template": f"https://github.com/search?q={skill_clean}+expense+tracker+starter",
                    "key_features": ["Data parsing", "Category summaries", "File persistence"]
                }
            ],
            "project_selected": None
        },
        {
            "phase_num": 2,
            "title": f"Phase 2: Core Fundamentals & Control Flow",
            "weeks": [max(2, weeks // 4 + 1), max(2, weeks // 2)],
            "topics": [
                {
                    "id": "t3",
                    "name": f"Conditionals, Loops & Control Structures",
                    "prerequisites": ["t2"],
                    "est_hours": min(hours_per_week, 10),
                    "difficulty": 2,
                    "subtopics": ["If/else decision branching", "For loops and while loops", "Breaking & continuing loops"],
                    "practice": [f"Implement 5 basic logic problems in {skill_clean}"],
                    "resource_queries": [f"{skill_clean} loops and conditions", f"{skill_clean} beginner exercises"],
                    "status": "pending",
                    "pre_resolved_resources": resolve_resources_for_queries([f"{skill_clean} loops and conditions"])
                },
                {
                    "id": "t4",
                    "name": f"Functions, Modules & Code Reusability",
                    "prerequisites": ["t3"],
                    "est_hours": min(hours_per_week, 10),
                    "difficulty": 2,
                    "subtopics": ["Defining functions & arguments", "Return values & scope", "Importing standard libraries"],
                    "practice": [f"Create a modular utility library in {skill_clean}"],
                    "resource_queries": [f"{skill_clean} functions tutorial", f"{skill_clean} modular programming"],
                    "status": "pending",
                    "pre_resolved_resources": resolve_resources_for_queries([f"{skill_clean} functions tutorial"])
                }
            ],
            "milestone_quiz": True,
            "project_options": [
                {
                    "id": "p2-a",
                    "title": f"Option A: Modular Student Quiz & Grade Evaluator in {skill_clean}",
                    "difficulty": "Intermediate",
                    "est_hours": 10,
                    "description": f"Architect a modular testing engine in {skill_clean} that evaluates student responses and prints grade analytics.",
                    "github_template": f"https://github.com/search?q={skill_clean}+quiz+engine",
                    "key_features": ["Modular functions", "Automated scoring", "Percentage reporting"]
                },
                {
                    "id": "p2-b",
                    "title": f"Option B: Text-Based Inventory & Task Management System",
                    "difficulty": "Intermediate",
                    "est_hours": 12,
                    "description": f"Create a task manager application in {skill_clean} featuring add, edit, delete, and completion status filtering.",
                    "github_template": f"https://github.com/search?q={skill_clean}+todo+cli",
                    "key_features": ["CRUD operations", "List filtering", "State management"]
                }
            ],
            "project_selected": None
        },
        {
            "phase_num": 3,
            "title": f"Phase 3: Intermediate Skill Application & Real-World Projects",
            "weeks": [max(3, weeks // 2 + 1), max(3, (3 * weeks) // 4)],
            "topics": [
                {
                    "id": "t5",
                    "name": f"Data Handling & API / File Integration",
                    "prerequisites": ["t4"],
                    "est_hours": min(hours_per_week, 12),
                    "difficulty": 3,
                    "subtopics": ["Reading & writing JSON / CSV files", "Connecting to REST APIs", "Handling user errors"],
                    "practice": [f"Build an API data fetcher using {skill_clean}"],
                    "resource_queries": [f"{skill_clean} api integration", f"{skill_clean} file handling tutorial"],
                    "status": "pending",
                    "pre_resolved_resources": resolve_resources_for_queries([f"{skill_clean} api integration"])
                },
                {
                    "id": "t6",
                    "name": f"Object-Oriented & Modular Architecture",
                    "prerequisites": ["t5"],
                    "est_hours": min(hours_per_week, 12),
                    "difficulty": 3,
                    "subtopics": ["Classes & objects", "Inheritance & encapsulation", "Clean code principles"],
                    "practice": [f"Refactor project using Object-Oriented patterns in {skill_clean}"],
                    "resource_queries": [f"{skill_clean} object oriented programming", f"{skill_clean} design patterns"],
                    "status": "pending",
                    "pre_resolved_resources": resolve_resources_for_queries([f"{skill_clean} object oriented programming"])
                }
            ],
            "milestone_quiz": True,
            "project_options": [
                {
                    "id": "p3-a",
                    "title": f"Option A: Fullstack Web Dashboard & REST API Service in {skill_clean}",
                    "difficulty": "Advanced",
                    "est_hours": 16,
                    "description": f"Engineered an end-to-end web application in {skill_clean} with REST API endpoints and data persistence.",
                    "github_template": f"https://github.com/search?q={skill_clean}+rest+api+starter",
                    "key_features": ["REST endpoints", "Database integration", "Frontend interface"]
                }
            ],
            "project_selected": None
        },
        {
            "phase_num": 4,
            "title": f"Phase 4: Advanced Optimization, Deployment & Placement Prep",
            "weeks": [max(4, (3 * weeks) // 4 + 1), weeks],
            "topics": [
                {
                    "id": "t7",
                    "name": f"Testing, Debugging & Performance Tuning",
                    "prerequisites": ["t6"],
                    "est_hours": min(hours_per_week, 14),
                    "difficulty": 4,
                    "subtopics": ["Writing automated unit tests", "Debugging execution errors", "Optimizing speed & memory"],
                    "practice": [f"Write a complete unit test suite for your {skill_clean} project"],
                    "resource_queries": [f"{skill_clean} unit testing guide", f"{skill_clean} performance tuning"],
                    "status": "pending",
                    "pre_resolved_resources": resolve_resources_for_queries([f"{skill_clean} unit testing guide"])
                }
            ],
            "milestone_quiz": True,
            "project_options": [
                {
                    "id": "p4-a",
                    "title": f"Option A: Production Portfolio Capstone in {skill_clean}",
                    "difficulty": "Production",
                    "est_hours": 20,
                    "description": f"Build and deploy a complete production-grade application in {skill_clean} with CI/CD and cloud hosting.",
                    "github_template": f"https://github.com/search?q={skill_clean}+production+project",
                    "key_features": ["CI/CD integration", "Cloud deployment", "Automated test suite"]
                }
            ],
            "project_selected": None
        }
    ]

    total_course_hours = sum(sum(t["est_hours"] for t in p["topics"]) for p in phases)

    return {
        "skill": skill_clean,
        "level": level,
        "total_weeks": weeks,
        "total_course_hours": total_course_hours,
        "completed_hours": 0,
        "completion_percentage": 0,
        "sections_completed": 0,
        "total_sections": sum(len(p["topics"]) for p in phases),
        "wellbeing_adjusted": False,
        "generated_by": "template",
        "phases": phases,
        "interview_topics": [
            f"Explain core concepts of {skill_clean} for beginners",
            f"How do you organize modular code in {skill_clean}?",
            f"Describe your end-to-end {skill_clean} capstone project."
        ]
    }


# ---------------------------------------------------------------------------
# AI-written roadmaps (Stage D, step 20)
# ---------------------------------------------------------------------------
import math
import urllib.parse

from pydantic import BaseModel, Field, field_validator

from models import llm


class _Topic(BaseModel):
    name: str = Field(min_length=3, max_length=120)
    subtopics: List[str] = Field(min_length=2, max_length=6)
    practice: List[str] = Field(min_length=1, max_length=3, description="Concrete exercises the student does")
    est_hours: int = Field(ge=1, le=40)
    search_queries: List[str] = Field(min_length=1, max_length=3, description="Search phrases to find tutorials, NOT links")


class _Project(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    difficulty: str = Field(description="Beginner | Intermediate | Advanced")
    est_hours: int = Field(ge=2, le=60)
    description: str = Field(min_length=10, max_length=500)
    key_features: List[str] = Field(min_length=2, max_length=5)


class _Phase(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    topics: List[_Topic] = Field(min_length=1, max_length=4)
    project_options: List[_Project] = Field(min_length=1, max_length=2)


class RoadmapPlan(BaseModel):
    skill_title: str = Field(min_length=2, max_length=80)
    is_learnable_skill: bool = Field(description="false if the input is not a real skill or is harmful")
    summary: str = Field(max_length=400)
    phases: List[_Phase] = Field(min_length=3, max_length=5)
    interview_topics: List[str] = Field(min_length=3, max_length=6)

    @field_validator("phases")
    @classmethod
    def _unique_topics(cls, phases):
        names = [t.name.strip().lower() for p in phases for t in p.topics]
        if len(set(names)) != len(names):
            raise ValueError("topic names must be unique")
        return phases


ROADMAP_SYSTEM = """You design step-by-step learning roadmaps for Indian college students.
Rules:
- The roadmap must fit THIS skill. Programming topics only for programming skills; for skills like public speaking,
  design or finance, use topics and practice that belong to that field.
- Order topics from basics to advanced; each topic builds on the earlier ones.
- Practice items are concrete tasks the student can do alone (e.g. "Record a 2-minute talk and note filler words").
- search_queries are short search phrases (e.g. "python list comprehension tutorial"); NEVER write URLs.
- Hours must be realistic for the level and fit the total study time given.
- Projects are small portfolio projects a student can finish in the given hours.
- Simple English. If the input is not a learnable skill or is harmful, set is_learnable_skill to false."""


class NotASkill(ValueError):
    pass


def _phase_weeks(phases: int, weeks: int) -> List[List[int]]:
    """Split the weeks over the phases (each phase gets at least one week)."""
    weeks = max(weeks, phases)
    bounds, start = [], 1
    for i in range(phases):
        end = round((i + 1) * weeks / phases)
        bounds.append([start, max(start, end)])
        start = max(start, end) + 1
    return bounds


def _search_url(base: str, q: str) -> str:
    return base + urllib.parse.quote_plus(q)


def build_from_plan(plan: RoadmapPlan, level: str, total_weeks: int, hours_per_week: int) -> Dict[str, Any]:
    """Turn the LLM plan into the roadmap shape the app uses (ids, weeks, prerequisites, links)."""
    budget = max(4, total_weeks * hours_per_week)
    planned = sum(t.est_hours for p in plan.phases for t in p.topics)
    # Keep 20% of the time for projects and revision; scale topic hours to fit.
    scale = min(2.0, (budget * 0.8) / planned) if planned else 1.0
    weeks = _phase_weeks(len(plan.phases), total_weeks)

    phases_out, tid, prev = [], 0, None
    for pi, ph in enumerate(plan.phases, 1):
        topics = []
        for t in ph.topics:
            tid += 1
            topic_id = f"t{tid}"
            topics.append({
                "id": topic_id,
                "name": t.name.strip(),
                "prerequisites": [prev] if prev else [],
                "est_hours": max(1, math.ceil(t.est_hours * scale)),
                "difficulty": min(5, pi),
                "subtopics": t.subtopics,
                "practice": t.practice,
                "resource_queries": t.search_queries,
                "status": "pending",
                "pre_resolved_resources": resolve_resources_for_queries(t.search_queries[:1]),
            })
            prev = topic_id
        options = [{
            "id": f"p{pi}-{chr(97 + oi)}",
            "title": f"Option {chr(65 + oi)}: {o.title.strip()}",
            "difficulty": o.difficulty,
            "est_hours": o.est_hours,
            "description": o.description,
            "github_template": _search_url("https://github.com/search?type=repositories&q=", f"{plan.skill_title} {o.title}"),
            "key_features": o.key_features,
        } for oi, o in enumerate(ph.project_options)]
        phases_out.append({
            "phase_num": pi,
            "title": f"Phase {pi}: {ph.title.strip()}",
            "weeks": weeks[pi - 1],
            "topics": topics,
            "milestone_quiz": True,
            "project_options": options,
            "project_selected": None,
        })

    return {
        "skill": plan.skill_title.strip(),
        "level": level,
        "summary": plan.summary,
        "total_weeks": max(total_weeks, len(plan.phases)),
        "total_course_hours": sum(t["est_hours"] for p in phases_out for t in p["topics"]),
        "completed_hours": 0,
        "completion_percentage": 0,
        "sections_completed": 0,
        "total_sections": tid,
        "wellbeing_adjusted": False,
        "generated_by": "ai",
        "phases": phases_out,
        "interview_topics": plan.interview_topics,
    }


def generate_roadmap(skill: str, level: str, total_weeks: int, hours_per_week: int) -> Dict[str, Any]:
    """AI-written roadmap for any skill; the fixed template when the LLM is not available."""
    skill = (skill or "").strip()[:80] or "Software Engineering"
    if llm.is_enabled():
        prompt = (f"Skill: {skill}\nStudent level: {level}\nTime: {total_weeks} weeks, about {hours_per_week} hours per week "
                  f"({total_weeks * hours_per_week} hours in total).\nMake {3 if total_weeks <= 6 else 4} to "
                  f"{4 if total_weeks <= 6 else 5} phases, 2-4 topics each. Keep every text short.")
        try:
            plan = llm.ask_json(ROADMAP_SYSTEM, prompt, RoadmapPlan, model=("smart", "fast"), temperature=0.3, max_tokens=4000)
            if not plan.is_learnable_skill:
                raise NotASkill(f"'{skill}' does not look like a skill we can build a roadmap for. Try e.g. 'Python', 'Public Speaking', 'UI Design'.")
            return build_from_plan(plan, level, total_weeks, hours_per_week)
        except llm.LLMUnavailable as err:
            logger.warning("AI roadmap failed, using template: %s", err)
    return generate_fallback_roadmap(skill, level, total_weeks, hours_per_week)
