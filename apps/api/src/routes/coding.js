// Coding practice: problem list, problem details, saved submissions and progress.
// Code runs in the student's own browser (Pyodide / Web Worker), never on the server.
import { Router } from 'express';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';

const PROBLEMS = JSON.parse(readFileSync(new URL('../../data/problems.json', import.meta.url), 'utf8'));
const BY_ID = new Map(PROBLEMS.map(p => [p.id, p]));
export const PROBLEM_COUNT = PROBLEMS.length;

const router = Router();

const submitSchema = z.object({
  problemId: z.string().refine(id => BY_ID.has(id), 'unknown problem'),
  language: z.enum(['python', 'javascript']),
  passed: z.number().int().min(0),
  total: z.number().int().min(1).max(100),
  code: z.string().min(1, 'write some code first').max(20000),
}).refine(v => v.passed <= v.total, { message: 'passed cannot be more than total', path: ['passed'] });

router.get('/problems', ah(async (req, res) => {
  const subs = await prisma.codingSubmission.groupBy({
    by: ['problemId'], where: { userId: req.user.id }, _max: { passed: true }, _count: true,
  });
  const solved = new Set((await prisma.codingSubmission.findMany({
    where: { userId: req.user.id, solved: true }, distinct: ['problemId'], select: { problemId: true },
  })).map(s => s.problemId));
  const tried = new Map(subs.map(s => [s.problemId, s._count]));
  res.json(PROBLEMS.map(p => ({
    id: p.id, title: p.title, difficulty: p.difficulty, tags: p.tags,
    solved: solved.has(p.id), attempts: tried.get(p.id) || 0,
  })));
}));

router.get('/problems/:id', ah(async (req, res) => {
  const p = BY_ID.get(req.params.id);
  if (!p) throw new HttpError(404, 'Problem not found.');
  const last = await prisma.codingSubmission.findFirst({
    where: { userId: req.user.id, problemId: p.id }, orderBy: { createdAt: 'desc' }, select: { language: true, code: true },
  });
  res.json({ ...p, last_submission: last });
}));

router.post('/submissions', validate(submitSchema), ah(async (req, res) => {
  const { problemId, language, passed, total, code } = req.body;
  const p = BY_ID.get(problemId);
  const expected = p.tests.length + p.hidden_tests.length;
  if (total !== expected) throw new HttpError(400, 'Please run all the tests before submitting.');
  const row = await prisma.codingSubmission.create({
    data: { userId: req.user.id, problemId, language, passed, total, solved: passed === total, code },
  });
  res.status(201).json({ id: row.id, solved: row.solved });
}));

router.get('/progress', ah(async (req, res) => {
  const solvedRows = await prisma.codingSubmission.findMany({
    where: { userId: req.user.id, solved: true }, distinct: ['problemId'], select: { problemId: true },
  });
  const solved = solvedRows.map(r => BY_ID.get(r.problemId)).filter(Boolean);
  res.json({
    total_problems: PROBLEMS.length,
    solved: solved.length,
    by_difficulty: ['Easy', 'Medium'].map(d => ({
      difficulty: d,
      solved: solved.filter(p => p.difficulty === d).length,
      total: PROBLEMS.filter(p => p.difficulty === d).length,
    })),
  });
}));

export default router;
