# Feature: ATS Resume and Skill-Gap Analyzer

## Overview
Analyzes student resumes against Job Descriptions using keyword extraction, ATS scoring, and skill-gap identification with bullet-point rewrite suggestions.

## Analysis Pipeline
1. Extract skills from resume text (regex + NLP keyword matching)
2. Extract required skills from JD
3. Compute ATS keyword match score
4. Identify missing critical skills
5. Score bullet point quality (action verb check)
6. Generate improved rewrite suggestions

## Scoring Dimensions
- ATS Match Score: Percentage of JD keywords found in resume
- Action Verb Score: Percentage of bullets starting with strong verbs
- Quantification Score: Percentage of bullets with numbers or metrics
- Skills Coverage: Tech skills present vs JD requirements
- Format Score: Sections present (skills, projects, education)

## Power Action Verbs (Detected)
Built, Developed, Architected, Engineered, Designed, Implemented, Optimized, Deployed, Led, Analyzed, Improved, Automated

## Weak Verbs (Penalized)
Helped, Assisted, Worked on, Did, Made, Was responsible for

## API Endpoint
POST /api/resume/analyze
Body: { resume_text, target_jd }
