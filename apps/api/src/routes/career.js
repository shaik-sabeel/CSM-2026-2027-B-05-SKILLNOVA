// Career tools: tutor, resume, interview, quizzes, resources, repo interview.
import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { callAi, forwardAudio } from '../services/ai.js';

// Speech-to-text costs provider quota: 30 recordings per student per 10 minutes.
const transcribeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, max: 30, standardHeaders: 'draft-7', legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  handler: (_req, res) => res.status(429).json({ error: 'Too many recordings. Please wait a few minutes or type your answer.' }),
});

const router = Router();
const text = (max) => z.string().max(max).optional().default('');

const tutorSchema = z.object({
  query: z.string().trim().min(1, 'type a question').max(2000),
  mode: z.enum(['explain', 'socratic', 'quick_revision']).default('explain'),
  topic: z.string().max(200).optional(),
});
const resumeSchema = z.object({
  resume_text: z.string().trim().min(30, 'paste at least a few lines of your resume').max(30000),
  target_jd: text(20000),
});
const questionsSchema = z.object({
  role: z.string().trim().max(80).default('Software Engineer'),
  round_type: z.string().max(40).optional(),
  resume_text: text(30000),
  target_jd: text(20000),
});
const evaluateSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  answer_text: z.string().max(20000).default(''),
  duration_sec: z.number().int().min(1).max(3600).default(45),
  ideal_points: z.array(z.string().max(300)).max(8).optional(),
  round: z.string().max(80).optional(),
  spoken: z.boolean().optional(),
  role: z.string().max(80).optional(),
  target_jd: text(20000),
});
const resourcesSchema = z.object({ queries: z.array(z.string().trim().min(1).max(200)).min(1).max(10) });
const repoSchema = z.object({ repo_url: z.string().trim().min(1, 'paste a GitHub link').max(300) });

router.post('/tutor/chat', validate(tutorSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/tutor/chat', req.body, 'AI Tutor'));
}));

router.post('/resume/analyze', validate(resumeSchema), ah(async (req, res) => {
  const result = await callAi('/ai/resume/analyze', req.body, 'Resume analyser', { timeout: 60000 });
  await prisma.$transaction([
    prisma.resumeAnalysis.create({
      data: { userId: req.user.id, atsScore: result.ats_score ?? 0, jdMatch: result.jd_match_percent ?? 0, result },
    }),
    prisma.user.update({ where: { id: req.user.id }, data: { resumeScore: result.ats_score ?? 0 } }),
  ]);
  res.json(result);
}));

router.post('/interview/questions', validate(questionsSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/interview/questions', req.body, 'Interview generator', { timeout: 60000 }));
}));

// Spoken answer -> text (Groq Whisper). Body is the raw recording (audio/webm etc., max 10 MB).
router.post('/interview/transcribe', transcribeLimiter,
  express.raw({ type: ['audio/*'], limit: '10mb' }),
  ah(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(400, 'Send the recording as audio (for example audio/webm).');
    res.json(await forwardAudio('/ai/interview/transcribe', req.body, req.get('content-type')));
  }));

router.post('/interview/evaluate', validate(evaluateSchema), ah(async (req, res) => {
  const result = await callAi('/ai/interview/evaluate', req.body, 'Interview evaluator', { timeout: 60000 });
  await prisma.interviewResult.create({
    data: { userId: req.user.id, question: req.body.question, score: Number(result.overall_score) || 0, result },
  });
  res.json(result);
}));

router.post('/resources/resolve', validate(resourcesSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/resources/resolve', req.body, 'Resource finder'));
}));

router.post('/repo/analyze', validate(repoSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/repo/analyze', req.body, 'Repo interviewer', { timeout: 60000 }));
}));

export default router;
