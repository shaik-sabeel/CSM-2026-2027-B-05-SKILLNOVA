"""
GitHub repository interview round: questions about the student's OWN project.

Reads the public repository (description, languages, topics, README, file list)
through the GitHub API and asks the LLM for questions with ideal points.
Without the LLM, questions are built from the languages and folders found.
"""
from __future__ import annotations

import base64
import logging
import os
import re
from typing import Any, Dict, List

import requests

from models import llm
from models.interview_engine import InterviewPlan

log = logging.getLogger("skillnova.repo")
API = "https://api.github.com"


def _get(url: str, **params):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "skillnova-interview"}
    token = os.getenv("GITHUB_TOKEN", "").strip()  # optional: raises the GitHub rate limit
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return requests.get(url, headers=headers, params=params or None, timeout=8)


class RepoError(ValueError):
    pass


def fetch_repo(owner: str, repo: str) -> Dict[str, Any]:
    r = _get(f"{API}/repos/{owner}/{repo}")
    if r.status_code == 404:
        raise RepoError("Repository not found. Check the link, and make sure the repository is public.")
    if r.status_code == 403:
        raise RepoError("GitHub is limiting requests right now. Please try again in a few minutes.")
    r.raise_for_status()
    meta = r.json()
    info = {
        "name": meta.get("name", repo), "owner": owner, "description": meta.get("description") or "",
        "stars": meta.get("stargazers_count", 0), "language": meta.get("language") or "",
        "topics": meta.get("topics") or [], "default_branch": meta.get("default_branch") or "main",
        "languages": [], "readme": "", "files": [],
    }
    try:
        info["languages"] = list(_get(f"{API}/repos/{owner}/{repo}/languages").json().keys())[:8]
        rd = _get(f"{API}/repos/{owner}/{repo}/readme")
        if rd.status_code == 200:
            info["readme"] = base64.b64decode(rd.json().get("content", "")).decode("utf-8", "ignore")[:4000]
        tr = _get(f"{API}/repos/{owner}/{repo}/git/trees/{info['default_branch']}", recursive="1")
        if tr.status_code == 200:
            paths = [t["path"] for t in tr.json().get("tree", []) if t.get("type") == "blob"]
            skip = ("node_modules/", "dist/", ".git/", "__pycache__/", "vendor/", ".min.")
            info["files"] = [p for p in paths if not any(s in p for s in skip)][:150]
    except requests.RequestException as err:
        log.warning("partial repo info: %s", err)
    return info


def _fallback_questions(info: Dict[str, Any]) -> List[Dict[str, Any]]:
    name = info["name"]
    langs = ", ".join(info["languages"][:3]) or info["language"] or "your stack"
    folders = sorted({p.split("/")[0] for p in info["files"] if "/" in p})[:4]
    qs = [
        ("Project Overview", f"Give a 2-minute overview of '{name}': what problem it solves, who uses it, and your role."),
        ("Architecture", f"'{name}' uses {langs}. Walk me through the architecture" + (f" and what the folders {', '.join(folders)} contain." if folders else ".")),
        ("Technical Decisions", f"Why did you choose {langs} for '{name}'? What would you change if you started again?"),
        ("Testing & Quality", f"How did you test '{name}', and how did you find and fix your hardest bug?"),
        ("Scaling", f"If '{name}' had 100,000 users tomorrow, what would break first and how would you fix it?"),
    ]
    return [{"id": i + 1, "round": r, "question": q, "intent": r, "rubric_focus": r,
             "ideal_points": ["Clear explanation", "Specific details from the project", "Trade-offs or lessons"]}
            for i, (r, q) in enumerate(qs)]


REPO_SYSTEM = """You interview a student about THEIR OWN GitHub project, like a senior engineer in a placement interview.
Use the README, languages and file list to ask 5 specific questions (architecture, a key file or module by name,
a technical decision and its trade-off, testing/debugging, and scaling or security). Each question has 3-4 ideal_points.
Do not ask about things that are not in the information given. Simple English."""


def analyze_github_repo(repo_url: str) -> Dict[str, Any]:
    clean = repo_url.strip().rstrip("/")
    m = re.search(r"github\.com/([A-Za-z0-9-]+)/([A-Za-z0-9._-]+)", clean)
    if not m:
        return {"error": "Please paste a GitHub repository link like https://github.com/owner/repo", "repo_url": repo_url}
    owner, repo = m.group(1), re.sub(r"\.git$", "", m.group(2))
    try:
        info = fetch_repo(owner, repo)
    except RepoError as err:
        return {"error": str(err), "repo_url": repo_url}
    except requests.RequestException:
        return {"error": "Could not reach GitHub. Please try again.", "repo_url": repo_url}

    questions, generated_by = None, "template"
    if llm.is_enabled():
        prompt = (f"Repository: {owner}/{info['name']}\nDescription: {info['description']}\n"
                  f"Languages: {', '.join(info['languages'])}\nTopics: {', '.join(info['topics'])}\n"
                  f"Files:\n" + "\n".join(info["files"][:120]) + f"\n\nREADME:\n{info['readme'][:3500]}")
        try:
            plan = llm.ask_json(REPO_SYSTEM, prompt, InterviewPlan, model=("smart", "fast"), temperature=0.4, max_tokens=2500)
            questions = [{"id": i + 1, "round": q.round, "question": q.question, "intent": q.intent,
                          "rubric_focus": q.intent, "ideal_points": q.ideal_points} for i, q in enumerate(plan.questions)]
            generated_by = "ai"
        except llm.LLMUnavailable as err:
            log.warning("AI repo questions failed: %s", err)
    questions = questions or _fallback_questions(info)
    return {
        "repo_url": repo_url, "repo_name": info["name"], "owner": owner, "language": info["language"],
        "languages": info["languages"], "stars": info["stars"], "summary": info["description"],
        "files_seen": len(info["files"]), "generated_by": generated_by,
        "tailored_questions": [q["question"] for q in questions], "questions": questions,
    }
