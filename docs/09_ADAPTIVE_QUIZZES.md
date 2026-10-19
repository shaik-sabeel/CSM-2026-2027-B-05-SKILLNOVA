# Feature: ATS Resume & Skill-Gap Analyzer

## Overview
Analyzes student resumes against Job Descriptions using keyword extraction, ATS scoring algorithms, and skill-gap identification — then suggests bullet-point rewrites using action verbs.

## Analysis Pipeline

`
Input: resume_text, target_jd (optional)

1. Extract skills from resume text (regex + NLP keyword matching)
2. Extract required skills from JD (if provided)
3. Compute ATS keyword match score
4. Identify missing critical skills
5. Score bullet point quality (action verb check)
6. Generate rewrite suggestions
7. Return comprehensive analysis report
`

## Scoring Dimensions

| Dimension | Description |
|---|---|
| ATS Match Score | % of JD keywords found in resume |
| Action Verb Score | % of bullets starting with strong verbs |
| Quantification Score | % of bullets with numbers/metrics |
| Skills Coverage | Tech skills present vs. JD requirements |
| Format Score | Sections present (skills, projects, education) |

## ATS-Detected Power Action Verbs
Built, Developed, Architected, Engineered, Designed, Implemented, Optimized, Deployed, Led, Managed, Analyzed, Improved, Reduced, Increased, Automated, Integrated

## Weak Verbs That Hurt ATS Score
Helped, Assisted, Worked on, Did, Made, Was responsible for

## API Endpoint
`
POST /api/resume/analyze
{
  "resume_text": "...",
  "target_jd": "..." (optional)
}
`

## Output Structure
`json
{
  "ats_score": 72,
  "matched_keywords": ["React", "Node.js", "PostgreSQL"],
  "missing_keywords": ["Docker", "Redis", "TypeScript"],
  "skill_gaps": ["Cloud deployment", "Container orchestration"],
  "bullet_rewrites": [
    {
      "original": "Helped build a web app",
      "improved": "Engineered responsive web application using React and Node.js, reducing page load time by 40%"
    }
  ],
  "overall_grade": "B+",
  "recommendations": [...]
}
`
"@ | Out-File -FilePath "c:\Users\shaik\OneDrive\Desktop\Final Year Proj\docs\08_RESUME_ANALYZER.md" -Encoding utf8

@"
# Feature: Adaptive Quizzes

## Overview
Dynamically generates topic-specific technical quizzes with difficulty adaptation, mastery scoring, and weak-topic tracking.

## Quiz Generation Algorithm

`
Input: topic, difficulty (beginner/intermediate/advanced)

1. Select topic from knowledge corpus
2. Generate 5–10 MCQ questions at specified difficulty
3. Each question: 4 options, 1 correct answer + explanation
4. Compute mastery score on submission
5. Identify weak sub-topics for targeted review
`

## Quiz Types

| Type | Description |
|---|---|
| Conceptual | Theoretical understanding questions |
| Code Reading | Analyze code snippets and select output |
| Debugging | Identify bugs in provided code |
| System Design | Architecture decision questions |
| Complexity | Big O analysis questions |

## Difficulty Scaling

- **Beginner**: Definitions, basic syntax, fundamental concepts
- **Intermediate**: Application, trade-offs, implementation patterns
- **Advanced**: Optimization, edge cases, system design decisions

## Mastery Scoring
`
mastery = correct_answers / total_questions × 100
< 60% → Needs Review
60–80% → Developing
80–90% → Proficient
> 90% → Mastered
`

## API Endpoint
`
POST /api/quizzes/generate
{
  "topic": "React Hooks",
  "difficulty": "intermediate"
}
`

## Integration with Roadmap
- Completing a quiz for a roadmap topic marks it as reviewed
- Mastery score feeds into study_consistency metric
- Low mastery topics flagged for re-study in roadmap dashboard
