// Career tools: tutor, resume, interview, quizzes, resources, repo interview.
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { callAi } from '../services/ai.js';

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
  role: z.string().max(80).optional(),
  target_jd: text(20000),
});
const quizSchema = z.object({
  topic: z.string().trim().min(1, 'enter a topic').max(80),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
});
const attemptSchema = z.object({
  topic: z.string().trim().min(1).max(80),
  score: z.number().int().min(0),
  total: z.number().int().min(1).max(200),
}).refine(v => v.score <= v.total, { message: 'score cannot be more than total', path: ['score'] });
const resourcesSchema = z.object({ queries: z.array(z.string().trim().min(1).max(200)).min(1).max(10) });
const repoSchema = z.object({ repo_url: z.string().trim().min(1, 'paste a GitHub link').max(300) });

router.post('/tutor/chat', validate(tutorSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/tutor/chat', req.body, 'AI Tutor'));
}));

router.post('/resume/analyze', validate(resumeSchema), ah(async (req, res) => {
  const result = await callAi('/ai/resume/analyze', req.body, 'Resume analyser');
  await prisma.$transaction([
    prisma.resumeAnalysis.create({
      data: { userId: req.user.id, atsScore: result.ats_score ?? 0, jdMatch: result.jd_match_percent ?? 0, result },
    }),
    prisma.user.update({ where: { id: req.user.id }, data: { resumeScore: result.ats_score ?? 0 } }),
  ]);
  res.json(result);
}));

router.post('/interview/questions', validate(questionsSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/interview/questions', req.body, 'Interview generator'));
}));

router.post('/interview/evaluate', validate(evaluateSchema), ah(async (req, res) => {
  const result = await callAi('/ai/interview/evaluate', req.body, 'Interview evaluator');
  await prisma.interviewResult.create({
    data: { userId: req.user.id, question: req.body.question, score: Number(result.overall_score) || 0, result },
  });
  res.json(result);
}));

router.post('/quizzes/generate', validate(quizSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/quiz/generate', req.body, 'Quiz generator'));
}));

// Saves a finished quiz so mastery can be tracked.
router.post('/quizzes/attempts', validate(attemptSchema), ah(async (req, res) => {
  const row = await prisma.quizAttempt.create({ data: { userId: req.user.id, ...req.body } });
  res.status(201).json(row);
}));

router.get('/quizzes/attempts', ah(async (req, res) => {
  res.json(await prisma.quizAttempt.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'asc' } }));
}));

router.post('/resources/resolve', validate(resourcesSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/resources/resolve', req.body, 'Resource finder'));
}));

router.post('/repo/analyze', validate(repoSchema), ah(async (req, res) => {
  res.json(await callAi('/ai/repo/analyze', req.body, 'Repo interviewer'));
}));

export default router;
