import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { callAi, callAiOr } from '../services/ai.js';

const router = Router();
const pct = z.number().min(0).max(100).default(0);

const readinessSchema = z.object({
  skill_mastery: pct, interview_score: pct, resume_score: pct, project_score: pct, study_consistency: pct,
});
const burnoutSchema = z.object({
  mood_history: z.array(z.number().int().min(1).max(5)).max(365).optional(),
  sleep_hours: z.array(z.number().min(0).max(24)).max(365).optional(),
  streak_breaks: z.number().int().min(0).max(365).default(0),
});
const pulseSchema = z.object({
  target_role: z.string().trim().max(80).default('Software Engineer'),
  user_skills: z.array(z.string().max(80)).max(100).optional(),
});

function roadmapStats(data) {
  let total = 0, done = 0;
  const doneNames = [];
  for (const p of data?.phases || []) {
    for (const t of p.topics || []) {
      total++;
      if (t.status === 'completed') { done++; doneNames.push(String(t.name).toLowerCase()); }
    }
  }
  const hasProject = (data?.phases || []).some(p => p.project_selected);
  return { total, done, doneNames, hasProject };
}

router.get('/dashboard/summary', ah(async (req, res) => {
  const user = req.user;
  const [roadmap, checkIns, interviews] = await Promise.all([
    prisma.roadmap.findFirst({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
    prisma.checkIn.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'asc' } }),
    prisma.interviewResult.aggregate({ where: { userId: user.id }, _avg: { score: true }, _count: true }),
  ]);

  const rs = roadmapStats(roadmap?.data);
  const skillMastery = rs.total ? Math.round((rs.done / rs.total) * 100) : 0;
  const interviewScore = interviews._count ? Math.round(interviews._avg.score || 0) : 0;
  const studyConsistency = (rs.done > 0 || checkIns.length > 0)
    ? Math.min(100, rs.done * 12 + checkIns.length * 15 + user.streak * 5)
    : 0;
  const targetRole = user.targetRole || roadmap?.skill || 'Software Engineer';

  const [readiness, burnout, jobPulse] = await Promise.all([
    callAiOr('/ai/readiness/predict', {
      skill_mastery: skillMastery,
      interview_score: interviewScore,
      resume_score: user.resumeScore,
      project_score: rs.hasProject ? 50 : 0,
      study_consistency: studyConsistency,
    }, null),
    callAiOr('/ai/burnout/predict', {
      mood_history: checkIns.map(c => c.moodRating),
      sleep_hours: checkIns.map(c => c.sleepHours ?? 7.5),
      streak_breaks: 0,
    }, null),
    callAiOr('/ai/jobpulse/analyze', { target_role: targetRole, user_skills: rs.doneNames }, null),
  ]);

  res.json({
    user: { id: user.id, name: user.name, email: user.email, targetRole },
    // null means "AI service unavailable"; the cards show their empty state instead of fake numbers.
    readiness,
    burnout,
    jobPulse,
    aiAvailable: !!(readiness && burnout && jobPulse),
    roadmapProgress: {
      hasActiveRoadmap: !!roadmap,
      skill: roadmap?.skill || targetRole,
      completedTopics: rs.done,
      totalTopics: rs.total,
      progressPct: skillMastery,
    },
    checkins: checkIns.map(c => ({
      id: c.id,
      date: c.createdAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      wbi: c.wbiScore,
      band: c.band,
      mood: c.moodRating,
    })),
    gamification: { streak: user.streak, restDayCredits: user.freezeCredits, restDayActive: user.restDayActive },
  });
}));

router.post('/gamification/use-freeze', ah(async (req, res) => {
  let user = req.user;
  let message = 'Rest day is already active today.';
  if (!user.restDayActive && user.freezeCredits > 0) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { freezeCredits: { decrement: 1 }, restDayActive: true },
    });
    message = 'Streak freeze activated for today';
  } else if (user.freezeCredits <= 0) {
    message = 'No rest-day credits left.';
  }
  res.json({ message, streak: user.streak, restDayCredits: user.freezeCredits, restDayActive: user.restDayActive });
}));

router.post('/readiness/predict', validate(readinessSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/readiness/predict', req.body, 'Readiness predictor'));
}));
router.post('/burnout/predict', validate(burnoutSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/burnout/predict', req.body, 'Burnout predictor'));
}));
router.post('/jobpulse/analyze', validate(pulseSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/jobpulse/analyze', req.body, 'Job market pulse'));
}));

export default router;
