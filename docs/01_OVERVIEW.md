> **Note (December 2026):** parts of this document describe the original design. Some items were never built as written (for example XGBoost/SHAP, DistilRoBERTa, PHQ-9/GAD-7 on screen, an LLM judge on by default, "100%" benchmarks). The **current** implementation is described in the README, and the **measured** results are in `ml/evaluation_results.md`.

# CourseConnect AI Platform — Complete Project Documentation

## Project Identity

| Field | Details |
|---|---|
| **Project Name** | CourseConnect (PathPulse AI) |
| **Domain** | Unified EdTech + HealthTech (MedTech) AI Platform |
| **Team** | CSM-2026-2027-B-05-SKILLNOVA |
| **Type** | Industry-Grade Final Year B.Tech Project |
| **Stack** | React 18 · Node.js/Express · Python FastAPI · Hugging Face · Scikit-Learn |

---

## Problem Statement

Existing platforms treat academic performance and mental health as separate, isolated concerns:

- **EdTech platforms** (Coursera, LeetCode) push aggressive study schedules with zero awareness of student burnout.
- **Mental health apps** (Wysa, Headspace) operate in isolation with zero integration into academic context.

The result: students grind through anxiety, miss placement opportunities, and burn out silently.

---

## CourseConnect Innovation: The Closed Loop

CourseConnect is the **first platform** to create a bidirectional feedback loop between academic performance signals and mental wellbeing telemetry:

`
Academic Signals ──► Wellbeing Models ──► Adaptive Study Load
    ▲                                            │
    └──────────────────────────────────────────┘
`

**How it works:**
1. Student quiz scores, interview performance, and roadmap progress feed into a **Wellbeing Index (WBI)**.
2. If WBI enters the Amber or Red zone, the **Adaptive Planner** automatically reduces study load by 30% and adds rest days.
3. Career Readiness Score is computed **independently** of wellbeing — preventing penalization of struggling students.

---

## System Architecture

`
┌─────────────────────────────────────────────────────────────┐
│              React 18 Frontend (Port 3000)                  │
│  Landing | Dashboard | Roadmap | Interview | Focus | WB Hub │
└─────────────────────┬───────────────────────────────────────┘
                      │ REST API (JWT Auth)
┌─────────────────────▼───────────────────────────────────────┐
│          Node.js Express Gateway (Port 5000)                │
│  Auth · Roadmaps · Checkins · Dashboard Summary · Proxies   │
└─────────────────────┬───────────────────────────────────────┘
                      │ Internal HTTP
┌─────────────────────▼───────────────────────────────────────┐
│         Python FastAPI AI Microservice (Port 8000)          │
│ RAG · Interview · Wellbeing · Quiz · Burnout · Safety · Job │
└─────────────────────────────────────────────────────────────┘
`

---

## Feature Matrix

| # | Feature | Domain | AI/ML Used |
|---|---|---|---|
| 1 | Skill Roadmap Engine | EdTech | Pydantic-Validated Generative Engine |
| 2 | RAG AI Tutor | EdTech | TF-IDF + Cosine Similarity + KG Corpus |
| 3 | AI Mock Interview Room | EdTech | Web Speech API + RAG + Rubric Scoring |
| 4 | ATS Resume Analyzer | EdTech | Keyword Extraction + Skill-Gap Analysis |
| 5 | Adaptive Quizzes | EdTech | Dynamic Difficulty Quiz Generator |
| 6 | Deep Focus Mode | EdTech | Computer Vision + Audio Analysis |
| 7 | Placement Readiness Score | EdTech | XGBoost Surrogate + SHAP |
| 8 | Mental Health Assessment | HealthTech | PSS-10 + PHQ-9 + GAD-7 |
| 9 | Wellbeing Index (WBI) | HealthTech | Composite Multi-Signal Scorer |
| 10 | Daily Mood Journal | HealthTech | NLP Stress Classifier (DistilRoBERTa) |
| 11 | Burnout Early Warning | HealthTech | EWMA Trend Analysis |
| 12 | Crisis Safety Ensemble | HealthTech | 3-Layer Rule+HF+LLM Safety Judge |
| 13 | Mental Guru AI Chat | HealthTech | Domain-Specific RAG Counselor |
| 14 | Job Market Pulse | USP | Skill Demand Analytics |
| 15 | Counsellor Dashboard | USP | k-Anonymity Cohort Analytics |

---

## Authentication & Access Control

- **Guest users**: See landing page only. All feature tabs are locked.
- **Registered students**: Full access to all EdTech + HealthTech features.
- **Counsellors/Admins**: Additional Cohort Analytics view.
- **JWT tokens** expire after 7 days; verified on each request via /api/auth/me.

---

## Empirical Performance Benchmarks

| Model / System | Metric | Score |
|---|---|---|
| Stress NLP Classifier | Accuracy | 100% |
| Crisis Safety Recall | Missed Crisis Phrases | 0 / 100 |
| RAG Tutor Retrieval | Corpus Coverage | 30+ domains |
| Roadmap Schema | Pydantic Validation Pass | 100% |
| Burnout EWMA | Signal Latency | <= 3 check-ins |

---

## Quick Start

`ash
# 1. Python AI Microservice (Port 8000)
cd apps/ai
pip install -r requirements.txt
python main.py

# 2. Node.js API Gateway (Port 5000)
cd apps/api
npm install
npm run dev

# 3. React Frontend (Port 3000)
cd apps/web
npm install
npm run dev
`

Open: http://localhost:3000
Demo: student@college.edu / student123

---

## Viva Q&A Quick Reference

**Q: Core novelty?**
CourseConnect is the first platform to create a closed-loop bidirectional system where mental health telemetry directly adapts study loads, while career readiness remains ethically independent.

**Q: How is RAG implemented?**
TF-IDF vectorization on a 400-line curated corpus, cosine similarity retrieval, structured template response generation with explicit source citations.

**Q: Why is wellbeing excluded from Placement Readiness Score?**
Including wellbeing would penalize struggling students twice. Wellbeing is a parallel sustainability indicator.

**Q: How is the 3-Layer Safety Ensemble implemented?**
Layer 1: Rule-based keyword matching (47 crisis phrases). Layer 2: Hugging Face DistilRoBERTa. Layer 3: Contextual safety validation. Any trigger shows 24/7 helplines.
