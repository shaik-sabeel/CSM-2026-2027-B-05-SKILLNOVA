# Skill Nova Student Eco
### Unified EdTech + HealthTech AI Platform

**Team:** CSM-2026-2027-B-05-SKILLNOVA | **Year:** 2026-2027 | **Status:** Pilot-ready (deploy kit, monitoring and pilot plan included)

---

## What Makes Skill Nova Student Eco Different

| Existing Tools | Skill Nova Student Eco |
|---|---|
| EdTech ignores burnout | Mental health data adapts study loads in real-time |
| Mental health apps have no academic context | Academic performance informs wellbeing risk detection |
| Mock interviews are generic | Role-specific, JD-tailored, voice-scored with STAR rubric |
| Roadmaps are static | Roadmaps adapt dynamically based on wellbeing band |
| No placement prediction ethics | Wellbeing intentionally excluded from career scoring |
| Top cluttered navbars | Sleek Left Sidebar navigation with live WBI status & quick drawer |

---

## Platform Features

### EdTech Core
| Feature | How it works today |
|---|---|
| Skill Roadmap Engine | Groq LLM plans phases, topics, practice tasks and projects for **any** skill, level and time budget (schema-checked; the app adds ids, weeks and search links; template fallback); stress lightens the plan |
| AI Tutor (RAG) | 26 Markdown notes → hybrid search (BGE-small embeddings + TF-IDF) → LLM answers **only from the found notes** with [n] citations; says when something is not in the notes |
| AI Mock Interview | LLM writes questions from the resume + JD (or from the student's **GitHub repo**); judges each answer for correctness, depth, structure and communication against key points; up to 2 follow-ups; spoken answers via **Groq Whisper**; real pace and filler words |
| Resume | PDF upload; explainable ATS checks; JD skill match; AI rewrites of the student's own bullets with a code check that **no skill or number is invented**; resume builder with PDF download |
| Adaptive Quizzes | AI-written MCQs saved in a shared question bank; graded on the server; difficulty follows scores; spaced revision (1, 2, 4 … 30 days) |
| Coding Practice | 30 DSA problems, 147 tests; Python (Pyodide) and JavaScript run in the student's browser; progress saved |
| Job & Internship Tracker | Board from Wishlist to Offer with deadlines and notes |
| Deep Focus Mode | Pomodoro timer with webcam / microphone distraction checks in the browser |
| Placement Readiness Score | Explainable weighted score from real activity (skills 35%, interview 25%, resume 15%, consistency 15%, project 10%); wellbeing is deliberately excluded |

### HealthTech Core
| Feature | How it works today |
|---|---|
| Stress check & PHQ-9 / GAD-7 | 6-question student stress check, plus the official PHQ-9 and GAD-7 screening questionnaires (published cut-offs; "symptoms", never a diagnosis). PHQ-9 item 9 (self-harm thoughts) always triggers the crisis response |
| Wellbeing Index & history | 0–100 from the answers, mood and journal (only signals the student gave); history charts over 7/30/90 days from real check-ins |
| Daily Journal | Local **RoBERTa GoEmotions** model (ONNX, runs on our server); journal text **encrypted at rest** (AES-256-GCM) |
| Study load that adapts to stress | Latest check-in (last 7 days) → suggestion to make the roadmap lighter (70%, 2 rest days) or rest pace (50%, 3 rest days); progress kept; back to normal any time |
| Crisis Safety Check | Rules + pattern families with negation guards, local emotion model, optional LLM judge (off by default). Any hit shows 24/7 helplines and creates a counsellor alert (named only with consent) |
| Counsellor alert queue | New → Contacted → In progress → Resolved, notes, follow-up dates, history; overdue after 24 h; journal text never shown |
| Appointments & chat | Counsellors offer times, students book (emails both ways); private student ↔ counsellor chat (encrypted, crisis-checked, "not for emergencies" notice) |
| Mental Guru | Crisis check first (fixed safety reply); otherwise AI replies (Groq, only if the student agreed) with strict rules, or offline replies |
| Counsellor dashboard | Real counts, band breakdown only from 5+ students (k-anonymity), unnamed signals, sessions and messages |


### Platform and launch
| Feature | How it works today |
|---|---|
| Notifications | In-app bell (both roles) and optional emails: session reminders 24 h / 1 h before, deadlines, revision due, replies, new and overdue crisis alerts |
| Installable app (PWA) | "Add to home screen" on phones; opens offline with a helpline banner; personal data is never cached on the device |
| Accessibility | axe-core scan of 20 pages: 0 critical / serious issues (labels, contrast, headings, dialogs) |
| Security | httpOnly cookie + CSRF header, helmet + strict CSP, rate limits incl. a per-student AI budget, AES-256-GCM for private text, CI dependency audits ([docs/SECURITY.md](docs/SECURITY.md)) |
| Deploy and backups | Docker Compose + Caddy (automatic HTTPS), nightly checked backups, tested restore ([docs/DEPLOY.md](docs/DEPLOY.md)) |
| Monitoring | `/api/health/ready`, privacy-safe JSON logs, optional Sentry, Uptime Kuma ([docs/MONITORING.md](docs/MONITORING.md)) |
| Pilot kit | Consent screen, "Send feedback", privacy notice, group-only pilot report, plan with SUS survey ([docs/pilot](docs/pilot)) |

---

## Technical Architecture

```
React 18 + Vite + React Router + TanStack Query      (web, port 3000 / nginx in Docker)
     |  REST, httpOnly session cookie
Node.js Express API (port 5000)  ──  PostgreSQL 16 (Prisma)
     |  internal HTTP (not public)
Python FastAPI AI service (port 8000)
     +-- Groq LLM (gpt-oss-120b / 20b) via one helper with fallbacks
     +-- fastembed BGE-small embeddings + scikit-learn TF-IDF (tutor search)
     +-- onnxruntime RoBERTa GoEmotions (journal emotions, local)
     +-- rules + EWMA + weighted scores (crisis, burnout, readiness)
```

---

## Quick Start

### Option A: Docker (easiest)

```bash
cp .env.example .env        # then set JWT_SECRET and DATA_ENCRYPTION_KEY (commands are in the file)
docker compose up --build
docker compose exec api npm run seed -- --force   # demo accounts (never on a real server)
```

Open http://localhost:8080. For a real server with HTTPS, see [docs/DEPLOY.md](docs/DEPLOY.md).

### Option B: Run each part yourself

You need Node.js 22, Python 3.12 and PostgreSQL 16.

```bash
# 1. Database: create an empty database, e.g. createdb skillnova

# 2. Python AI service (port 8000)
cd apps/ai
python -m venv .venv && .venv/bin/pip install -r requirements.txt   # Windows: .venv\Scripts\pip
.venv/bin/python -m uvicorn main:app --port 8000

# 3. Node API (port 5000)
cd apps/api
cp .env.example .env          # set DATABASE_URL and JWT_SECRET
npm install
npx prisma migrate deploy     # create the tables
npm run seed                  # demo accounts
npm run dev

# 4. Web app (port 3000)
cd apps/web
npm install && npm run dev
```

Open http://localhost:3000

**Demo accounts:** student@college.edu / student123 · counsellor@college.edu / counsellor123

**Roles:** students sign up themselves. Counsellor accounts are created by the college:
`cd apps/api && npm run create-counsellor -- name@college.edu "Full Name"` (prints a one-time password).

### Tests

```bash
cd apps/ai  && pip install -r requirements-dev.txt && python -m pytest
cd apps/api && npm test     # needs a test database: TEST_DATABASE_URL (name must contain "test")
cd apps/web && npm test
```

GitHub Actions runs all of them, plus a Docker build, on every push and pull request.

---

## Documentation

Each feature has dedicated documentation in `/docs/`:

| File | Feature |
|---|---|
| 01_OVERVIEW.md | Full platform overview + architecture |
| 02_RAG_AI_TUTOR.md | RAG Tutor implementation details |
| 03_MOCK_INTERVIEW.md | Mock interview system + scoring |
| 04_ROADMAP_ENGINE.md | Adaptive roadmap generation |
| 05_MENTAL_HEALTH_HUB.md | Mental health + safety system |
| 06_DEEP_FOCUS_MODE.md | Pomodoro + distraction guardian |
| 07_PLACEMENT_READINESS.md | ML readiness predictor |
| 08_RESUME_ANALYZER.md | ATS resume analyzer |
| 09_ADAPTIVE_QUIZZES.md | Quiz system |
| 10_COUNSELLOR_DASHBOARD.md | Cohort analytics |
| guides/STUDENT_GUIDE.md, guides/COUNSELLOR_GUIDE.md | How to use Skill Nova, per role |
| API.md | Every API endpoint, who may call it |
| SECURITY.md | Protections, limits, audit results, accepted risks |
| DEPLOY.md | Server, HTTPS, backups, go-live checklist |
| MONITORING.md | Health checks, logs, alerts, weekly checks |
| pilot/PILOT_PLAN.md, pilot/CONSENT_FORM.md | Running the pilot study |
| VIVA_SCRIPT.md | 12-minute demo script and likely questions |

---

## Measured Results

Measured with `ml/evaluate_models.py` on labelled test sets in `apps/ai/eval/` (full report: `ml/evaluation_results.md`).
The sentences were written and labelled by the team: they are **not** clinical data or real student messages, so these numbers compare methods; they do not guarantee real-world performance.

| What | Method | Result |
|---|---|---|
| Crisis detection, **held-out** set (80 sentences, never used for tuning) | Rules (phrases + patterns) | **85% recall**, 97% precision (6 missed, 1 false alarm) |
| | Rules + Groq LLM judge (`SAFETY_LLM_JUDGE=all`) | **98% recall**, 98% precision (1 missed, 1 false alarm) |
| Stress in journal entries (120 sentences) | Old keyword counting | 20% recall |
| | Local RoBERTa GoEmotions model | **88% recall**, 100% precision |
| AI Tutor finds the right note (44 questions) | Keywords only | 95% first, 98% in top 3 |
| | Embeddings + keywords | 98% first, **100% in top 3**; 10/10 off-topic questions rejected (thresholds tuned on this set) |

Earlier versions of this README claimed "100%" accuracy and recall. Those numbers came from 4 test sentences and are withdrawn.

---

## Viva Quick Reference

**Q: What is the novelty?**
Most tools we found handle careers *or* wellbeing. Skill Nova links them in a closed loop: stress adapts the study load, while the career score deliberately leaves wellbeing out. Full demo script: [docs/VIVA_SCRIPT.md](docs/VIVA_SCRIPT.md).

**Q: How does RAG work?**
The tutor's notes are Markdown files split into sections. A question is matched two ways, by meaning (BGE-small embeddings) and by words (TF-IDF), and the rankings are merged (Reciprocal Rank Fusion). The top sections go to the LLM with the rule "answer only from these notes and cite them as [n]". If no section is relevant, the tutor says the topic is not in the notes.

**Q: Why exclude wellbeing from readiness score?**
Penalizing anxious students twice (stress + lower career score) violates ethical AI principles. Wellbeing is a parallel sustainability metric.

**Q: How does the crisis safety work?**
Layer 1: phrases and pattern families (plans, means, goodbyes, "never wake up"), with guards for negation ("I would never hurt myself") and topics ("suicide prevention project"). Layer 2: a local emotion model (its score alone never raises an alarm, because sadness is not suicide risk). Layer 3 (optional): an LLM judge. Any hit shows 24/7 helplines (Tele-MANAS 14416) and, if the student agreed, alerts the counsellor. On our held-out set, the rules alone catch 85%; rules + LLM judge catch 98%.

**Q: Why is the LLM judge off by default?**
It sends journal text to an outside AI provider. That is sensitive health data, so it must be a clear, informed choice (consent page and college approval) before it is switched on.
