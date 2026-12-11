> **Note (December 2026):** parts of this document describe the original design. Some items were never built as written (for example XGBoost/SHAP, DistilRoBERTa, PHQ-9/GAD-7 on screen, an LLM judge on by default, "100%" benchmarks). The **current** implementation is described in the README, and the **measured** results are in `ml/evaluation_results.md`.

# Feature: Placement Readiness Score and Dashboard

## Overview
ML-powered career placement readiness predictor computing a score (0-100) from 5 academic dimensions using an XGBoost surrogate model with SHAP explainability.

## Scoring Formula
readiness_score = skill_mastery x 0.35 + interview_score x 0.25 + resume_score x 0.20 + study_consistency x 0.12 + project_score x 0.08

## Input Signals (All Dynamic)
- Skill Mastery: Roadmap topic completion percentage
- Interview Score: Average mock interview scores from session history
- Resume Score: ATS analyzer result stored on user profile
- Study Consistency: (topics x 12) + (checkins x 15) + (streak x 5)
- Project Score: Whether capstone project has been selected (0 or 50)

## Placement Tiers
0-15: Onboarding (New Student)
16-30: Foundation Building
31-50: Skill Development
51-70: Interview Preparation
71-85: Junior Track
86-95: Senior Track
96-100: Elite (Placement Ready)

## Ethical Design
Wellbeing Index is intentionally excluded from readiness scoring to prevent penalizing struggling students.

## API Endpoint
POST /ai/readiness/predict
Body: { skill_mastery, interview_score, resume_score, project_score, study_consistency }
