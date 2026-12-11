"""
Resume analysis: ATS checks, job-description (JD) match, and AI rewrites of the
student's OWN bullet points. The AI is told never to invent facts or numbers:
where a number would help, it writes a placeholder such as [X%] for the student
to fill in honestly.
"""
from __future__ import annotations

import io
import logging
import re
from typing import Any, Dict, List

from pydantic import BaseModel, Field

from models import llm

log = logging.getLogger("skillnova.resume")

SKILLS = [
    "python", "java", "javascript", "typescript", "c++", "c#", "go", "kotlin", "swift", "php", "ruby", "rust",
    "react", "angular", "vue", "next.js", "node.js", "express", "django", "flask", "fastapi", "spring boot", ".net",
    "html", "css", "tailwind", "sql", "mysql", "postgresql", "mongodb", "redis", "firebase", "graphql", "rest api",
    "docker", "kubernetes", "aws", "azure", "gcp", "linux", "git", "github actions", "ci/cd", "jenkins", "terraform",
    "machine learning", "deep learning", "nlp", "computer vision", "pandas", "numpy", "scikit-learn", "tensorflow",
    "pytorch", "power bi", "tableau", "excel", "data structures", "algorithms", "system design", "oop", "dbms",
    "operating systems", "computer networks", "microservices", "unit testing", "jest", "selenium", "figma", "agile",
]
SECTIONS = {
    "education": r"\beducation\b|\bacademic",
    "skills": r"\b(technical )?skills\b",
    "projects": r"\bprojects?\b",
    "experience": r"\b(work )?experience\b|\binternships?\b",
}
ACTION_VERBS = ("built", "developed", "designed", "implemented", "created", "led", "improved", "reduced", "increased",
                "optimized", "optimised", "automated", "deployed", "engineered", "analyzed", "analysed", "launched",
                "migrated", "integrated", "tested", "trained", "managed", "organized", "organised", "won")
WEAK_STARTS = ("worked on", "responsible for", "helped", "did ", "was part of", "involved in", "assisted")


def _has(skill: str, text: str) -> bool:
    return re.search(r"(?<![a-z0-9])" + re.escape(skill) + r"(?![a-z0-9])", text) is not None


def extract_bullets(resume_text: str, limit: int = 8) -> List[str]:
    """Lines that look like resume bullet points (projects / experience)."""
    out = []
    for raw in resume_text.splitlines():
        line = raw.strip()
        clean = re.sub(r"^[-*•●▪◦]\s*", "", line)
        if len(clean.split()) < 5 or re.fullmatch(r"[A-Z &/]+", clean):
            continue
        if line[:1] in "-*•●▪◦" or ":" in clean[:60] or clean.lower().startswith(WEAK_STARTS + ACTION_VERBS):
            out.append(clean[:300])
    return out[:limit]


def ats_checks(text: str) -> Dict[str, Any]:
    low = text.lower()
    words = len(re.findall(r"\b\w+\b", text))
    bullets = extract_bullets(text, 50)
    quantified = sum(bool(re.search(r"\d", b)) for b in bullets)
    strong = sum(b.lower().startswith(ACTION_VERBS) for b in bullets)
    weak = [b for b in bullets if b.lower().startswith(WEAK_STARTS)]
    return {
        "has_email": bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", text)),
        "has_phone": bool(re.search(r"(\+?\d[\d\s-]{8,}\d)", text)),
        "has_links": bool(re.search(r"github\.com|linkedin\.com", low)),
        "sections": {name: bool(re.search(rx, low)) for name, rx in SECTIONS.items()},
        "word_count": words,
        "length_ok": 250 <= words <= 900,
        "bullets": len(bullets),
        "quantified_bullets": quantified,
        "action_verb_bullets": strong,
        "weak_bullets": weak[:5],
    }


def ats_score(checks: Dict[str, Any], skills_found: int) -> int:
    """0-100 from simple, explainable checks (each line in the UI shows why points were lost)."""
    s = 0
    s += 10 if checks["has_email"] else 0
    s += 5 if checks["has_phone"] else 0
    s += 5 if checks["has_links"] else 0
    s += 5 * sum(checks["sections"].values())  # max 20
    s += 10 if checks["length_ok"] else 4
    s += min(15, skills_found * 2)
    b = max(1, checks["bullets"])
    s += round(15 * checks["action_verb_bullets"] / b) if checks["bullets"] else 0
    s += round(20 * checks["quantified_bullets"] / b) if checks["bullets"] else 0
    return int(max(0, min(100, s)))


class Rewrite(BaseModel):
    original: str
    improved: str = Field(description="One line: action verb + what + how/tech + result. Use [X], [X%] for unknown numbers.")
    why: str = Field(max_length=200)


class ResumeAI(BaseModel):
    jd_required_skills: List[str] = Field(default_factory=list, max_length=25, description="Skills/tools the JD asks for, short names")
    rewrites: List[Rewrite] = Field(default_factory=list, max_length=8)
    top_suggestions: List[str] = Field(default_factory=list, max_length=5)


RESUME_SYSTEM = """You are a resume coach for Indian college students applying to tech jobs.
1. List the skills/tools the job description requires (short names like "React", "REST APIs", "Docker").
2. Rewrite each given bullet point: start with a strong action verb, say what was built, which technology, and the result.
   NEVER invent facts, numbers, users, companies or technologies that are not in the original bullet. If a number would
   help but is unknown, use a placeholder like [X], [X%] or [N users] for the student to fill in honestly.
3. Give up to 5 specific suggestions for THIS resume (e.g. missing sections, which JD skills to show if they have them).
Simple English."""


def rewrite_problems(original: str, improved: str) -> List[str]:
    """Facts the rewrite added that are not in the student's original bullet (they must never be invented)."""
    o, i = original.lower(), improved.lower()
    problems = [f'adds "{sk}", which is not in the original' for sk in SKILLS if _has(sk, i) and not _has(sk, o)]
    outside = re.sub(r"\[[^\]]*\]", "", improved)  # [X], [X%] placeholders are allowed
    for num in set(re.findall(r"\d+(?:[.,]\d+)?", outside)):
        if num not in original:
            problems.append(f'adds the number {num}, which is not in the original (use a placeholder like [X])')
    return problems


def _checked_rewrites(bullets: List[str], ai: "ResumeAI", prompt: str) -> List[Dict[str, Any]]:
    """Keep rewrites of real bullets that add no new facts; ask once to fix the others, then drop what is still wrong."""
    originals = {b.strip().lower(): b for b in bullets}
    good, bad = [], []
    for r in ai.rewrites:
        orig = originals.get(r.original.strip().lower())
        if not orig:
            continue
        problems = rewrite_problems(orig, r.improved)
        (bad if problems else good).append((orig, r, problems))
    if bad:
        fix = "\n".join(f'- Original: "{o}"\n  Your rewrite: "{r.improved}"\n  Problem: {"; ".join(p)}' for o, r, p in bad)
        try:
            again = llm.ask_json(RESUME_SYSTEM, prompt + "\n\nThese rewrites added facts that are not in the original. "
                                 "Rewrite ONLY these bullets again, using only facts from the original:\n" + fix,
                                 ResumeAI, model=("smart", "fast"), temperature=0.2, max_tokens=1500)
            for r in again.rewrites:
                orig = originals.get(r.original.strip().lower())
                if orig and not rewrite_problems(orig, r.improved) and all(g[0] != orig for g in good):
                    good.append((orig, r, []))
        except llm.LLMUnavailable:
            pass
    order = {b: n for n, b in enumerate(bullets)}
    return [{"original": o, "improved": r.improved, "why": r.why} for o, r, _ in sorted(good, key=lambda g: order[g[0]])]


def analyze_resume(resume_text: str, target_jd: str = "") -> Dict[str, Any]:
    text_low = resume_text.lower()
    found = [s for s in SKILLS if _has(s, text_low)]
    jd_skills = [s for s in SKILLS if target_jd and _has(s, target_jd.lower())]
    checks = ats_checks(resume_text)
    rewrites, suggestions, graded_by = [], [], "rules"

    bullets = extract_bullets(resume_text)
    if llm.is_enabled() and (bullets or target_jd):
        prompt = (f"Job description:\n{(target_jd or '(none)')[:3000]}\n\nBullet points to rewrite:\n"
                  + "\n".join(f"- {b}" for b in bullets) + f"\n\nFull resume (for context):\n{resume_text[:4000]}")
        try:
            ai = llm.ask_json(RESUME_SYSTEM, prompt, ResumeAI, model=("smart", "fast"), temperature=0.3, max_tokens=2500)
            rewrites = _checked_rewrites(bullets, ai, prompt)[:8]
            suggestions = ai.top_suggestions
            for s in ai.jd_required_skills:  # add JD skills our list did not know
                k = s.strip().lower()
                if k and k not in jd_skills:
                    jd_skills.append(k)
            graded_by = "ai"
        except llm.LLMUnavailable as err:
            log.warning("AI resume help failed: %s", err)

    matched = [s for s in jd_skills if _has(s, text_low)]
    missing = [s for s in jd_skills if s not in matched]
    jd_match = round(100 * len(matched) / len(jd_skills)) if jd_skills else None

    if not suggestions:
        if not checks["sections"]["projects"]:
            suggestions.append("Add a PROJECTS section with 2-3 projects and what you built.")
        if checks["bullets"] and checks["quantified_bullets"] < checks["bullets"] / 2:
            suggestions.append("Add real numbers to your bullets (users, speed, accuracy, time saved).")
        if checks["weak_bullets"]:
            suggestions.append("Start bullets with action verbs (Built, Designed, Improved) instead of 'Worked on' or 'Responsible for'.")
        if missing:
            suggestions.append(f"If you know them, show these JD skills: {', '.join(missing[:6])}.")
        if not checks["has_links"]:
            suggestions.append("Add your GitHub and LinkedIn links.")

    return {
        "ats_score": ats_score(checks, len(found)),
        "jd_match_percent": jd_match,
        "extracted_skills": found,
        "jd_skills": jd_skills,
        "matched_skills": matched,
        "missing_skills": missing,
        "ats_checks": checks,
        "suggestions": suggestions,
        "bullet_rewrites": rewrites,
        "sample_bullet_rewrites": rewrites,  # older screens read this name
        "graded_by": graded_by,
    }


MAX_PDF_BYTES = 5 * 1024 * 1024


class PdfError(ValueError):
    pass


def pdf_to_text(data: bytes) -> Dict[str, Any]:
    """Text from an uploaded PDF resume (text PDFs only; scanned images have no text)."""
    if not data:
        raise PdfError("The file is empty.")
    if len(data) > MAX_PDF_BYTES:
        raise PdfError("The PDF is larger than 5 MB.")
    if not data.startswith(b"%PDF"):
        raise PdfError("This is not a PDF file.")
    from pypdf import PdfReader
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise PdfError("This PDF is password-protected. Please upload an unlocked copy.")
        pages = [p.extract_text() or "" for p in reader.pages[:5]]
    except PdfError:
        raise
    except Exception:
        raise PdfError("Could not read this PDF. Try exporting it again from Word or Google Docs.")
    text = re.sub(r"[ \t]+", " ", "\n".join(pages)).strip()
    if len(text) < 50:
        raise PdfError("No text found. If the PDF is a scanned image, ATS systems cannot read it either: export a text PDF.")
    return {"text": text[:30000], "pages": len(reader.pages)}
