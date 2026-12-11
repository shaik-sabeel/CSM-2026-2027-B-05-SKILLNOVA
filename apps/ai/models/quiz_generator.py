"""
Quiz questions for any topic.

With the LLM: new multiple-choice questions for the topic and difficulty,
based on the tutor's notes when they cover the topic, checked by a schema
(4 different options, one correct answer, an explanation). The API stores
them in a question bank, so most quizzes come from the bank, not the LLM.

Without the LLM: the small built-in bank below.

Options are always shuffled here, so the right answer is not always A.
"""
from __future__ import annotations

import logging
import random
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator

from models import llm

log = logging.getLogger("skillnova.quiz")

TOPIC_QUIZ_BANK = {
    "python": [
        {
            "question": "What is the key difference between lists and tuples in Python?",
            "options": ["Lists are mutable, tuples are immutable", "Tuples are mutable, lists are immutable",
                        "Lists cannot store strings", "Tuples are always slower than lists"],
            "answer": 0,
            "explanation": "Lists can be changed after creation; tuples cannot.",
        },
        {
            "question": "Which decorator defines a method that receives neither the instance nor the class?",
            "options": ["@staticmethod", "@classmethod", "@property", "@abstractmethod"],
            "answer": 0,
            "explanation": "@staticmethod gets no self or cls argument.",
        },
    ],
    "sql": [
        {
            "question": "Which SQL clause filters groups produced by GROUP BY?",
            "options": ["HAVING", "WHERE", "ORDER BY", "FILTER"],
            "answer": 0,
            "explanation": "HAVING filters groups after aggregation; WHERE filters rows before grouping.",
        }
    ],
    "react": [
        {
            "question": "What is the main purpose of the useEffect hook in React?",
            "options": ["To run side effects such as data fetching after render", "To change state without re-rendering",
                        "To write inline CSS", "To replace Redux"],
            "answer": 0,
            "explanation": "useEffect runs side effects (fetching, subscriptions) after the component renders.",
        }
    ],
}

GENERIC = [
    {
        "question": "In {topic}, what is considered good practice for keeping code or work modular?",
        "options": ["High cohesion and low coupling", "One huge file for everything",
                    "Changing global state everywhere", "Skipping tests"],
        "answer": 0,
        "explanation": "Focused parts (high cohesion) with few dependencies (low coupling) are easier to change and test.",
    },
    {
        "question": "How should you find what makes {topic} work slow?",
        "options": ["Measure with profiling tools before changing anything", "Buy more memory without measuring",
                    "Remove error handling", "Copy the code into more threads"],
        "answer": 0,
        "explanation": "Measure first; then fix the real bottleneck.",
    },
]


class MCQ(BaseModel):
    question: str = Field(min_length=10, max_length=400)
    options: List[str] = Field(min_length=4, max_length=4)
    answer: int = Field(ge=0, le=3, description="Index (0-3) of the correct option")
    explanation: str = Field(min_length=10, max_length=500, description="Why the answer is right, in 1-2 sentences")

    @field_validator("options")
    @classmethod
    def _distinct(cls, opts):
        clean = [o.strip() for o in opts]
        if any(not o for o in clean) or len({o.lower() for o in clean}) != 4:
            raise ValueError("options must be 4 different, non-empty texts")
        if any(o.lower() in ("all of the above", "none of the above") for o in clean):
            raise ValueError("do not use 'all/none of the above'")
        return clean


class QuizSet(BaseModel):
    is_valid_topic: bool = Field(description="false if the topic is not something students study, or is harmful")
    questions: List[MCQ] = Field(min_length=1, max_length=10)


QUIZ_SYSTEM = """You write multiple-choice questions for Indian college students preparing for exams and placements.
Rules:
- Exactly 4 options; exactly one is correct; wrong options must be believable (common mistakes), not silly.
- Test understanding (what happens, which is better and why, spot the bug), not trivia.
- Difficulty: beginner = basic definitions and simple use; intermediate = applying concepts, typical interview questions;
  advanced = tricky cases, complexity, design trade-offs.
- When notes are given and they cover the topic, base the questions on them.
- Never repeat the questions listed under "Avoid".
- Simple English. Code inside questions may use backticks.
- If the topic is not something students study, or is harmful, set is_valid_topic to false and return one placeholder question."""


class NotATopic(ValueError):
    pass


def _shuffle(q: Dict[str, Any]) -> Dict[str, Any]:
    order = list(range(len(q["options"])))
    random.shuffle(order)
    return {**q, "options": [q["options"][i] for i in order], "answer": order.index(q["answer"])}


def _static(topic: str) -> List[Dict[str, Any]]:
    t = topic.strip().lower()
    for key, qs in TOPIC_QUIZ_BANK.items():
        if key in t:
            return qs
    return [{**q, "question": q["question"].format(topic=topic.title())} for q in GENERIC]


def _notes_for(topic: str) -> str:
    try:
        from models.knowledge_base import get_kb
        hits = [h for h in get_kb().search(topic, 3) if h.relevant][:2]
        return "\n\n".join(f"{h.chunk.label}:\n{h.chunk.text[:1500]}" for h in hits)
    except Exception:  # the quiz must work even if the notes cannot be searched
        return ""


def generate_dynamic_quiz(topic: str, difficulty: str = "intermediate", count: int = 5,
                          avoid: Optional[List[str]] = None) -> Dict[str, Any]:
    topic = (topic or "").strip()[:80] or "General Programming"
    difficulty = difficulty if difficulty in ("beginner", "intermediate", "advanced") else "intermediate"
    count = max(1, min(10, count))
    questions: List[Dict[str, Any]] = []
    generated_by = "bank"

    if llm.is_enabled():
        notes = _notes_for(topic)
        avoid_txt = "\n".join(f"- {a[:150]}" for a in (avoid or [])[:30]) or "(none)"
        prompt = (f"Topic: {topic}\nDifficulty: {difficulty}\nNumber of questions: {count}\n"
                  f"Avoid:\n{avoid_txt}\n\nNotes:\n{notes or '(no notes for this topic)'}")
        try:
            qs = llm.ask_json(QUIZ_SYSTEM, prompt, QuizSet, model=("fast", "smart"), temperature=0.7, max_tokens=3000)
            if not qs.is_valid_topic:
                raise NotATopic(f"'{topic}' does not look like a study topic. Try e.g. 'Python', 'DBMS', 'Operating Systems'.")
            seen = {a.strip().lower() for a in (avoid or [])}
            questions = [q.model_dump() for q in qs.questions if q.question.strip().lower() not in seen][:count]
            generated_by = "ai"
        except llm.LLMUnavailable as err:
            log.warning("AI quiz failed, using the small bank: %s", err)

    if not questions:
        questions = _static(topic)

    return {
        "topic": topic.title() if topic.islower() else topic,
        "difficulty": difficulty,
        "total_questions": len(questions),
        "generated_by": generated_by,
        "questions": [_shuffle(q) for q in questions],
    }
