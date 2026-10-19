# Feature: Adaptive Skill Roadmap Engine

## Overview
Generates structured, week-by-week learning roadmaps for any skill (technical or non-technical) with validated milestones, capstone projects, and wellbeing-aware load adjustment.

## Generation Algorithm

`
Input: skill, level, total_weeks, hours_per_week, wellbeing_band

1. Parse skill domain → select appropriate phase templates
2. Generate N phases (Foundation → Core → Advanced → Capstone)
3. Assign topics per phase with estimated hours
4. Generate 3 capstone project options per phase
5. If wellbeing_band != 'Green':
   → Reduce daily hours by 30%
   → Add 2 rest days per week
   → Slow phase transitions by 1 week
6. Return validated Pydantic roadmap object
`

## API Endpoint

`
POST /api/roadmaps
{
  "skill": "Machine Learning",
  "level": "beginner",
  "total_weeks": 8,
  "hours_per_week": 10,
  "wellbeing_band": "Green"
}
`

## Roadmap Data Model

`json
{
  "skill": "Machine Learning",
  "level": "beginner",
  "total_weeks": 8,
  "phases": [
    {
      "phase_num": 1,
      "title": "Python & Math Foundations",
      "topics": [
        {
          "id": "t-1",
          "name": "Python Basics",
          "est_hours": 5,
          "status": "pending"
        }
      ],
      "capstone_projects": [...]
    }
  ]
}
`

## Topic Status Tracking
- pending → in_progress → completed
- Dashboard auto-calculates: completion_percentage, completed_hours, study_consistency

## Wellbeing-Adaptive Mode
When WBI enters Amber band:
- Study hours reduced by 30%
- Phase duration extended by 1 week
- Rest day topics added between intensive modules

When WBI enters Red band:
- Roadmap paused (no new assignments)
- Only review/consolidation topics remain active
- Counsellor notified if consent given

## Supported Skill Domains
Technical: Python, JavaScript, React, Node.js, Machine Learning, Data Science, System Design, DevOps, SQL, DSA, Cloud (AWS/GCP/Azure)
Non-Technical: Public Speaking, Project Management, UX Design, Digital Marketing, Finance
