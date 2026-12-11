import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { callAi } from '../services/ai.js';
import { presentCheckIn } from '../lib/present.js';
import { encryptText } from '../lib/crypto.js';
import { crisisSource, recordCrisis } from '../services/alerts.js';

const score = z.number().int().min(0).max(4);

const analyzeSchema = z.object({
  assessment_answers: z.array(score).length(6, 'answer all 6 questions').optional(),
  phq9_scores: z.array(z.number().int().min(0).max(3)).length(9).optional(),
  gad7_scores: z.array(z.number().int().min(0).max(3)).length(7).optional(),
  mood_rating: z.number().int().min(1).max(5).default(3),
  sleep_hours: z.number().min(0).max(24).optional(),
  journal_text: z.string().max(5000).optional(),
});

const guruSchema = z.object({
  query: z.string().trim().min(1, 'type a message').max(2000),
  mood_rating: z.number().int().min(1).max(5).default(3),
  history: z.array(z.object({ from: z.enum(['student', 'guru']), text: z.string().max(3000) })).max(12).optional(),
});

/** Analyse a check-in with the AI service and save it. The AI result also carries the crisis check. */
async function analyseAndSave(user, body) {
  const analysis = await callAi('/ai/wellbeing/analyze', {
    assessment_answers: body.assessment_answers,
    phq9_scores: body.phq9_scores,
    gad7_scores: body.gad7_scores,
    mood_rating: body.mood_rating,
    journal_text: body.journal_text,
  }, 'Wellbeing analyser');

  const safetyEval = analysis.safety_eval || { is_crisis: !!analysis.is_crisis };
  // Crisis -> counsellor alert (if the student agreed) or an anonymous count. This does not
  // depend on "save my check-ins": sharing with the counsellor is a separate choice.
  if (safetyEval.is_crisis) await recordCrisis(user, { source: crisisSource(analysis), band: analysis.band });
  // The student turned off "save my wellbeing check-ins": show the result, keep nothing.
  if (!user.consentWellbeing) return { analysis: { ...analysis, saved: false }, row: null };
  const row = await prisma.checkIn.create({
    data: {
      userId: user.id,
      moodRating: body.mood_rating,
      sleepHours: body.sleep_hours ?? null,
      journalText: encryptText(body.journal_text || null), // encrypted at rest (AES-256-GCM)
      wbiScore: analysis.wbi_score,
      band: analysis.band,
      isCrisis: !!safetyEval.is_crisis,
      analysis,
      safetyEval,
    },
  });
  return { analysis: { ...analysis, saved: true }, row };
}

const router = Router();

router.get('/wellbeing/schema', ah(async (_req, res) => {
  res.json(await callAi('/ai/wellbeing/schema', undefined, 'Wellbeing analyser'));
}));

// Used by the Wellbeing page: returns the analysis (and saves the check-in).
router.post('/wellbeing/analyze', validate(analyzeSchema), ah(async (req, res) => {
  const { analysis } = await analyseAndSave(req.user, req.body);
  res.json(analysis);
}));

// Same as above but returns the saved check-in.
router.post('/checkins', validate(analyzeSchema), ah(async (req, res) => {
  const { row, analysis } = await analyseAndSave(req.user, req.body);
  if (!row) return res.json({ saved: false, wellbeing_analysis: analysis });
  res.status(201).json(presentCheckIn(row, req.user.name));
}));

router.get('/checkins', ah(async (req, res) => {
  const rows = await prisma.checkIn.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'asc' } });
  res.json(rows.map(r => presentCheckIn(r, req.user.name)));
}));

router.post('/mental-guru/chat', validate(guruSchema), ah(async (req, res) => {
  // AI replies only if the student said yes; otherwise the offline replies (nothing leaves our servers).
  const reply = await callAi('/ai/mental-guru/chat', { ...req.body, use_ai: req.user.consentGuruAi === true }, 'Mental Guru', { timeout: 60000 });
  if (reply.is_crisis) await recordCrisis(req.user, { source: 'guru', band: 'Red' });
  res.json(reply);
}));

export default router;
