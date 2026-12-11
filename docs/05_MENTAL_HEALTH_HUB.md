> **Note (December 2026):** parts of this document describe the original design. Some items were never built as written (for example XGBoost/SHAP, DistilRoBERTa, PHQ-9/GAD-7 on screen, an LLM judge on by default, "100%" benchmarks). The **current** implementation is described in the README, and the **measured** results are in `ml/evaluation_results.md`.

# Feature: Mental Health & Wellbeing Hub

## Overview
A comprehensive mental health sanctuary that combines clinical screening tools (PHQ-9, GAD-7, PSS-10), NLP-powered journal analysis, EWMA burnout prediction, and a 3-layer crisis safety ensemble — all presented in a calming, safe interface.

## Components

### 1. Mental Health Assessment (6-Question MCQ)
- Clinical PSS-10-derived questions covering: Academic Overwhelm, Sleep Quality, Somatic Anxiety, Social Isolation, Emotional Regulation, Positive Affect
- 5 options per question (scored 0–4)
- Computes Wellbeing Index (WBI) score

### 2. PHQ-9 (Patient Health Questionnaire — Depression Screen)
- 9 clinical questions, 4-option Likert scale (0–3)
- Threshold scoring: Minimal (0-4), Mild (5-9), Moderate (10-14), Moderately Severe (15-19), Severe (20+)

### 3. GAD-7 (Generalized Anxiety Disorder Scale)
- 7 clinical questions
- Thresholds: Minimal (0-4), Mild (5-9), Moderate (10-14), Severe (15+)

### 4. Composite Wellbeing Index (WBI)
`
WBI = 0.4 × PSS_score + 0.3 × PHQ9_score + 0.3 × GAD7_score + NLP_journal_boost
`
Bands:
- Green (0–39): Stable — full study load
- Amber (40–69): Watch — 30% load reduction
- Red (70–100): Support needed — workload paused + counsellor alert

### 5. Daily Mood & Encrypted Journal
- Mood rating 1–5 with emoji scale
- Text journal entry processed by NLP stress classifier
- Emotion detection: joy, sadness, anger, anxiety, neutral
- Stress probability: 0.0 – 1.0

### 6. Mental Guru AI Chat
- Domain-specific RAG counsellor for mental health queries
- Grounded in verified psychological resources
- Context-aware responses based on current mood rating

### 7. 3-Layer Crisis Safety Ensemble
`
Layer 1: Rule-Based Keyword Matching
  47 crisis phrases (suicide ideation, self-harm, hopelessness)
  → Immediate intercept if ANY phrase detected

Layer 2: Hugging Face DistilRoBERTa Classifier
  → Stress probability threshold: 0.85+

Layer 3: Contextual Safety Validation
  → Cross-references journal sentiment + mood rating

ALL THREE VOTE → Crisis = Immediate helpline display
`

Helplines displayed (India):
- Tele-MANAS: 14416 (24/7 free mental health)
- iCall: 9152987821
- Vandrevala Foundation: 1860-2662-345

### 8. EWMA Burnout Predictor
Uses Exponentially Weighted Moving Average on mood_history:
`python
ewma_mood = mood_history[-1]
for mood in reversed(mood_history[:-1]):
    ewma_mood = 0.3 * mood + 0.7 * ewma_mood
burnout_score = max(0, 100 - (ewma_mood / 5.0) * 100)
`
Levels: Optimal | Watch | Elevated | Critical

### 9. Stress Dashboard Visualization
Charts rendered using Recharts:
- Radar chart: PSS-10 domain breakdown (6 axes)
- Line chart: WBI trend over time
- Pie chart: Wellbeing band distribution

## API Endpoints

`
GET  /api/wellbeing/schema          — Get assessment questions
POST /api/wellbeing/analyze         — Analyze wellbeing + generate dashboard
POST /api/checkins                  — Save daily check-in
GET  /api/checkins                  — Get all user check-ins
POST /api/mental-guru/chat          — Mental Guru AI chat
`

## Privacy & Consent
- All journal entries stored only in user's session (no third-party sharing)
- Counsellor access requires explicit counsellorShare: true consent
- k-anonymity enforced (k >= 5) in cohort analytics
- Anonymous mode available for sensitive entries

## Wellbeing Integration with Academic Features
- Roadmap load automatically adjusts on wellbeing band change
- Dashboard burnout card reflects real check-in history
- Interview preparation paused during Red band
