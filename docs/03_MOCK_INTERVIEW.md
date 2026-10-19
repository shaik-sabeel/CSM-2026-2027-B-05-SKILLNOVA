# Feature: AI Mock Interview Room

## Overview
A 30-minute AI-powered mock interview system with role-based question generation, real-time speech recognition via Web Speech API, filler word detection, speech pace analysis, and STAR-rubric scoring.

## Workflow

`
1. Setup Phase
   - Select target role (Full Stack, AI/ML, Data Science, etc.)
   - Upload resume text (optional — enables tailored questions)
   - Paste Job Description (optional — improves relevance)

2. Interview Phase
   - AI generates 10-15 tailored questions based on role + resume + JD
   - Student answers verbally via browser microphone
   - Web Speech API transcribes speech to text in real-time

3. Evaluation Phase (per answer)
   - STAR Rubric: Situation/Task/Action/Result completeness check
   - Filler Word Detection: "um", "like", "basically", "you know"
   - Speech Pace: Words Per Minute (WPM) — ideal 120–160 WPM
   - Technical Accuracy: RAG-grounded relevance check
   - Confidence Score: Composite rubric score (0–100)

4. Analytics Phase
   - Overall interview score
   - Per-question breakdown
   - Improvement recommendations
`

## API Endpoints

`
POST /api/interview/questions
Body: { role, resume_text, target_jd }

POST /api/interview/evaluate
Body: { question, answer_text, duration_sec, role, target_jd }
`

## Scoring Dimensions

| Dimension | Weight | Description |
|---|---|---|
| Technical Accuracy | 40% | RAG-grounded correctness |
| STAR Framework | 25% | Answer structure completeness |
| Clarity & Fluency | 20% | Low filler words, good pace |
| Depth & Examples | 15% | Specific examples provided |

## Supported Roles

- Full Stack Software Engineer
- AI & ML Systems Engineer
- Data Science & Analytics
- Backend Systems Engineer
- Frontend React Developer
- DevOps & Cloud Engineer
- Product Manager (Technical)

## Speech Pace Analysis
- Below 100 WPM: Too slow — confidence concern
- 100–120 WPM: Slightly slow — acceptable
- 120–160 WPM: Optimal — ideal range
- Above 160 WPM: Too fast — comprehension risk

## Filler Word Detection
Detected: um, uh, like, basically, you know, so yeah, kind of, sort of, right
Each filler reduces fluency score by 2 points.

## GitHub Repository Interview Mode
Students can optionally paste a GitHub repo URL for a specialized repository deep-dive interview focusing on code quality, architecture decisions, and technical choices.
