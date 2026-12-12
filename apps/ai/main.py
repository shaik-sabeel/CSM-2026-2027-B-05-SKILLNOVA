import os
import sys
import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

# Settings such as GROQ_API_KEY come from apps/ai/.env (never committed).
from dotenv import load_dotenv
load_dotenv(os.path.join(CURRENT_DIR, ".env"))

from models.roadmap_generator import generate_roadmap, NotASkill
from models.resource_engine import resolve_resources_for_queries
from models.rag_tutor import generate_tutor_response
from models.resume_analyzer import analyze_resume, pdf_to_text, PdfError
from models.interview_engine import ai_interview_flow, ai_evaluate_answer
from models.transcribe import transcribe, TranscribeError
from models.wellbeing_analyzer import calculate_wellbeing_index, STRESS_ASSESSMENT_QUESTIONS, score_assessment_questionnaire
from models.safety_layer import check_crisis_safety_ensemble
from models.adaptive_planner import adapt_roadmap_for_wellbeing, apply_load_mode, mode_for_band
from models.readiness_predictor import predict_placement_readiness
from models.quiz_generator import generate_dynamic_quiz, NotATopic
from models.repo_interviewer import analyze_github_repo
from models.burnout_predictor import predict_burnout_risk
from models.job_pulse import analyze_job_market_pulse
from models.mental_guru import get_mental_guru_advice, get_guru_reply
from models.stress_dashboard import generate_stress_dashboard
from models import llm

app = FastAPI(
    title="CourseConnect AI Service",
    description="Python FastAPI Microservice for Machine Learning, RAG, Mental Wellbeing, USP Agents, and Safety Ensemble",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Schemas ---
class RoadmapReq(BaseModel):
    skill: str
    level: str = "beginner"
    total_weeks: int = 8
    hours_per_week: int = 10
    wellbeing_band: Optional[str] = "Green"

class ResourceReq(BaseModel):
    queries: List[str]

class TutorReq(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    mode: str = "explain"
    topic: Optional[str] = None

class ResumeReq(BaseModel):
    resume_text: str
    target_jd: Optional[str] = ""

class InterviewGenReq(BaseModel):
    role: str = "Software Engineer"
    round_type: str = "technical"
    resume_text: Optional[str] = ""
    target_jd: Optional[str] = ""

class InterviewEvalReq(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)
    answer_text: str = Field("", max_length=20000)
    duration_sec: int = Field(45, ge=1, le=3600)
    ideal_points: Optional[List[str]] = None
    round: Optional[str] = ""
    spoken: bool = True
    role: Optional[str] = "Software Engineer"
    target_jd: Optional[str] = ""

class WellbeingReq(BaseModel):
    assessment_answers: Optional[List[int]] = None
    phq9_scores: Optional[List[int]] = None
    gad7_scores: Optional[List[int]] = None
    mood_rating: int = 3
    journal_text: Optional[str] = None

class MentalGuruReq(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    mood_rating: int = Field(3, ge=1, le=5)
    history: Optional[List[Dict[str, Any]]] = None  # last turns: {"from": "student"|"guru", "text": "..."}
    use_ai: bool = False  # only true when the student agreed to AI replies

class SafetyReq(BaseModel):
    text: str
    stress_prob: float = 0.0

class ReplanReq(BaseModel):
    roadmap: Dict[str, Any]
    wbi_score: Optional[float] = None
    wbi_band: Optional[str] = None
    mode: Optional[str] = None  # normal | lighter | rest (wins over the band)

class ReadinessReq(BaseModel):
    skill_mastery: float = 0.0
    interview_score: float = 0.0
    resume_score: float = 0.0
    project_score: float = 0.0
    study_consistency: float = 0.0

class QuizGenReq(BaseModel):
    topic: str = Field(..., min_length=1, max_length=80)
    difficulty: str = "intermediate"
    count: int = Field(5, ge=1, le=10)
    avoid: Optional[List[str]] = None

class RepoReq(BaseModel):
    repo_url: str

class BurnoutReq(BaseModel):
    mood_history: Optional[List[int]] = None
    sleep_hours: Optional[List[float]] = None
    streak_breaks: int = 0

class JobPulseReq(BaseModel):
    target_role: str = "Software Engineer"
    user_skills: Optional[List[str]] = None

# --- API Endpoints ---

def _warm_up():
    """Load the knowledge base and emotion model in the background, so the first student does not wait."""
    try:
        from models.knowledge_base import get_kb
        from models import emotion_model
        get_kb()
        emotion_model.available()
    except Exception as err:  # never stop the service because of this
        print(f"warm-up failed: {err}")


@app.on_event("startup")
def start_warm_up():
    if os.getenv("WARM_UP", "1") == "1":
        import threading
        threading.Thread(target=_warm_up, daemon=True).start()


@app.get("/")
def read_root():
    from models import emotion_model, knowledge_base, safety_layer
    kb = knowledge_base._KB
    return {
        "status": "online",
        "service": "Skill Nova AI Engine",
        "version": "2.0.0",
        "llm": llm.status(),
        "knowledge_base": {"loaded": kb is not None, "sections": len(kb.chunks) if kb else 0,
                           "embeddings": bool(kb and kb.uses_embeddings)},
        "emotion_model": emotion_model._state.get("ok"),
        "safety_llm_judge": safety_layer.judge_mode(),
    }

@app.post("/ai/roadmap")
def create_roadmap(req: RoadmapReq):
    try:
        raw_roadmap = generate_roadmap(req.skill, req.level, req.total_weeks, req.hours_per_week)
        if req.wellbeing_band and req.wellbeing_band != "Green":
            return adapt_roadmap_for_wellbeing(raw_roadmap, 50.0, req.wellbeing_band)
        return raw_roadmap
    except NotASkill as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/ai/resources/resolve")
def resolve_resources(req: ResourceReq):
    return resolve_resources_for_queries(req.queries)

@app.post("/ai/tutor/chat")
def tutor_chat(req: TutorReq):
    return generate_tutor_response(req.query, mode=req.mode, user_topic=req.topic)

@app.post("/ai/resume/parse-pdf")
async def parse_resume_pdf(request: Request):
    try:
        return pdf_to_text(await request.body())
    except PdfError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/ai/resume/analyze")
def run_resume_analysis(req: ResumeReq):
    return analyze_resume(req.resume_text, req.target_jd or "")

@app.post("/ai/interview/questions")
def get_interview_questions(req: InterviewGenReq):
    return ai_interview_flow(req.resume_text or "", req.target_jd or "", req.role)

@app.post("/ai/interview/evaluate")
def evaluate_interview(req: InterviewEvalReq):
    return ai_evaluate_answer(req.question, req.answer_text, req.duration_sec, req.role or "Software Engineer",
                              req.ideal_points, req.round or "", req.spoken)


@app.post("/ai/interview/transcribe")
async def transcribe_answer(request: Request):
    audio = await request.body()
    try:
        return transcribe(audio, request.headers.get("content-type", ""))
    except TranscribeError as e:
        raise HTTPException(status_code=e.status, detail=str(e))

@app.post("/ai/quiz/generate")
def create_quiz(req: QuizGenReq):
    try:
        return generate_dynamic_quiz(req.topic, req.difficulty, req.count, req.avoid)
    except NotATopic as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/ai/wellbeing/schema")
def get_wellbeing_schema():
    return {"questions": STRESS_ASSESSMENT_QUESTIONS}

@app.post("/ai/wellbeing/analyze")
def analyze_wellbeing(req: WellbeingReq):
    result = calculate_wellbeing_index(
        assessment_answers=req.assessment_answers,
        phq9_scores=req.phq9_scores,
        gad7_scores=req.gad7_scores,
        mood_rating=req.mood_rating,
        journal_text=req.journal_text
    )
    # Attach chart-ready dashboard data
    result["dashboard"] = generate_stress_dashboard(
        wbi_score=result["wbi_score"],
        band=result["band"],
        assessment_answers=req.assessment_answers,
        journal_nlp=result["breakdown"].get("journal_nlp") if (req.journal_text or "").strip() else None,
    )
    return result

@app.post("/ai/mental-guru/chat")
def mental_guru_chat(req: MentalGuruReq):
    return get_guru_reply(req.query, req.mood_rating, req.history or [], req.use_ai)

@app.post("/ai/safety/check")
def check_safety(req: SafetyReq):
    return check_crisis_safety_ensemble(req.text, req.stress_prob)

@app.post("/ai/planner/replan")
def replan_roadmap(req: ReplanReq):
    mode = req.mode or mode_for_band(req.wbi_band or "Green")
    try:
        return apply_load_mode(req.roadmap, mode, req.wbi_band)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/ai/readiness/predict")
def predict_readiness(req: ReadinessReq):
    return predict_placement_readiness(
        skill_mastery=req.skill_mastery,
        interview_score=req.interview_score,
        resume_score=req.resume_score,
        project_score=req.project_score,
        study_consistency=req.study_consistency
    )

# --- USP Feature Endpoints ---

@app.post("/ai/repo/analyze")
def analyze_repo(req: RepoReq):
    result = analyze_github_repo(req.repo_url)
    if result.get("error"):
        raise HTTPException(status_code=400, detail=result["error"])
    return result

@app.post("/ai/burnout/predict")
def predict_burnout(req: BurnoutReq):
    return predict_burnout_risk(
        mood_history=req.mood_history if req.mood_history is not None else [],
        sleep_hours=req.sleep_hours if req.sleep_hours is not None else [],
        streak_breaks=req.streak_breaks
    )

@app.post("/ai/jobpulse/analyze")
def analyze_job_pulse(req: JobPulseReq):
    return analyze_job_market_pulse(
        target_role=req.target_role,
        user_skills=req.user_skills if req.user_skills is not None else []
    )

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
