// Quizzes: question bank, server-side grading, adaptive difficulty, spaced revision.
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { callAi } from '../services/ai.js';

const router = Router();
const LEVELS = ['beginner', 'intermediate', 'advanced'];
const QUIZ_SIZE = 5;
const DAY = 24 * 60 * 60 * 1000;

const startSchema = z.object({
  topic: z.string().trim().min(1, 'enter a topic').max(80),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced', 'auto']).default('auto'),
});
const submitSchema = z.object({
  answers: z.array(z.object({ questionId: z.string().min(1), chosen: z.number().int().min(-1).max(3) })).min(1).max(20),
});

/** "  Operating   Systems " -> "operating systems" (one bank and one schedule per topic). */
export const topicKeyOf = (t) => t.trim().toLowerCase().replace(/\s+/g, ' ');

/** Suggested level from the last two finished quizzes on this topic. */
export async function recommendedDifficulty(userId, topicKey) {
  const last = await prisma.quizAttempt.findMany({
    where: { userId, topicKey, completedAt: { not: null } },
    orderBy: { completedAt: 'desc' },
    take: 2,
  });
  if (!last.length) return 'beginner';
  const level = LEVELS.indexOf(last[0].difficulty);
  const pct = last.reduce((a, q) => a + q.score / q.total, 0) / last.length;
  if (pct >= 0.8) return LEVELS[Math.min(2, level + 1)];
  if (pct < 0.5) return LEVELS[Math.max(0, level - 1)];
  return LEVELS[Math.max(0, level)];
}

/** Leitner-style schedule: good score doubles the gap (max 30 days), weak score resets it to 1 day. */
export function nextReview(prev, pct, now = new Date()) {
  let intervalDays = prev?.intervalDays ?? 1;
  let streak = prev?.streak ?? 0;
  if (pct >= 0.8) {
    intervalDays = prev ? Math.min(30, intervalDays * 2) : 2;
    streak += 1;
  } else if (pct < 0.6) {
    intervalDays = 1;
    streak = 0;
  }
  return { intervalDays, streak, dueAt: new Date(now.getTime() + intervalDays * DAY) };
}

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

router.post('/start', validate(startSchema), ah(async (req, res) => {
  const { topic } = req.body;
  const topicKey = topicKeyOf(topic);
  const recommended = await recommendedDifficulty(req.user.id, topicKey);
  const difficulty = req.body.difficulty === 'auto' ? recommended : req.body.difficulty;

  // Questions this student saw in their last 3 quizzes on this topic are skipped.
  const recent = await prisma.quizAttempt.findMany({
    where: { userId: req.user.id, topicKey }, orderBy: { createdAt: 'desc' }, take: 3, select: { questionIds: true },
  });
  const seen = new Set(recent.flatMap(r => (Array.isArray(r.questionIds) ? r.questionIds : [])));

  let bank = await prisma.quizQuestion.findMany({ where: { topicKey, difficulty } });
  let fresh = bank.filter(q => !seen.has(q.id));
  let generatedBy = 'bank';

  if (fresh.length < QUIZ_SIZE) {
    const ai = await callAi('/ai/quiz/generate', {
      topic, difficulty, count: QUIZ_SIZE, avoid: bank.map(q => q.question).slice(-30),
    }, 'Quiz generator', { timeout: 60000 });
    generatedBy = ai.generated_by;
    // Only AI-written questions go into the shared bank (the built-in ones are generic).
    if (ai.generated_by === 'ai') {
      await prisma.quizQuestion.createMany({
        data: ai.questions.map(q => ({
          topicKey, difficulty, question: q.question, options: q.options, answer: q.answer, explanation: q.explanation,
        })),
        skipDuplicates: true,
      });
      bank = await prisma.quizQuestion.findMany({ where: { topicKey, difficulty } });
      fresh = bank.filter(q => !seen.has(q.id));
    } else {
      // No AI: serve the built-in questions without storing them.
      fresh = ai.questions.map((q, i) => ({ id: `builtin-${i}`, ...q }));
    }
  }

  const picked = shuffle(fresh.length >= QUIZ_SIZE ? fresh : [...fresh, ...shuffle(bank.filter(q => seen.has(q.id)))])
    .slice(0, QUIZ_SIZE);
  if (!picked.length) throw new HttpError(502, 'Could not prepare a quiz right now. Please try again.');

  const builtin = picked[0].id.startsWith('builtin-');
  const attempt = await prisma.quizAttempt.create({
    data: {
      userId: req.user.id, topic, topicKey, difficulty, total: picked.length,
      questionIds: picked.map(q => q.id),
      // Built-in questions are not in the bank, so keep their answers with the attempt for grading.
      details: builtin ? { builtin: picked.map(q => ({ id: q.id, answer: q.answer, explanation: q.explanation })) } : undefined,
    },
  });

  res.status(201).json({
    attemptId: attempt.id,
    topic,
    difficulty,
    recommended_difficulty: recommended,
    generated_by: generatedBy,
    questions: picked.map(q => ({ id: q.id, question: q.question, options: q.options })), // no answers
  });
}));

router.post('/:attemptId/submit', validate(submitSchema), ah(async (req, res) => {
  const attempt = await prisma.quizAttempt.findFirst({ where: { id: req.params.attemptId, userId: req.user.id } });
  if (!attempt) throw new HttpError(404, 'Quiz not found.');
  if (attempt.completedAt) throw new HttpError(409, 'This quiz was already submitted.');

  const ids = attempt.questionIds || [];
  const builtin = attempt.details?.builtin;
  const key = builtin
    ? new Map(builtin.map(q => [q.id, q]))
    : new Map((await prisma.quizQuestion.findMany({ where: { id: { in: ids } } })).map(q => [q.id, q]));
  const chosen = new Map(req.body.answers.map(a => [a.questionId, a.chosen]));

  const results = ids.map(id => {
    const q = key.get(id);
    const pick = chosen.has(id) ? chosen.get(id) : -1;
    return { questionId: id, chosen: pick, correct: !!q && pick === q.answer, answer: q?.answer ?? null, explanation: q?.explanation ?? '' };
  });
  const score = results.filter(r => r.correct).length;
  const pct = ids.length ? score / ids.length : 0;

  const prev = await prisma.topicReview.findUnique({ where: { userId_topicKey: { userId: req.user.id, topicKey: attempt.topicKey } } });
  const sched = nextReview(prev, pct);

  await prisma.$transaction([
    prisma.quizAttempt.update({
      where: { id: attempt.id },
      data: { score, completedAt: new Date(), details: { ...(attempt.details || {}), results: results.map(({ questionId, chosen: c, correct }) => ({ questionId, chosen: c, correct })) } },
    }),
    prisma.topicReview.upsert({
      where: { userId_topicKey: { userId: req.user.id, topicKey: attempt.topicKey } },
      create: { userId: req.user.id, topicKey: attempt.topicKey, topic: attempt.topic, lastScorePct: Math.round(pct * 100), ...sched },
      update: { topic: attempt.topic, lastScorePct: Math.round(pct * 100), ...sched },
    }),
  ]);

  res.json({
    score,
    total: ids.length,
    results,
    next_review_at: sched.dueAt,
    next_review_in_days: sched.intervalDays,
    recommended_difficulty: await recommendedDifficulty(req.user.id, attempt.topicKey),
  });
}));

// Topics to revise (due now first), with mastery from recent scores.
router.get('/review', ah(async (req, res) => {
  const reviews = await prisma.topicReview.findMany({ where: { userId: req.user.id }, orderBy: { dueAt: 'asc' } });
  const now = Date.now();
  res.json(reviews.map(r => ({
    topic: r.topic,
    due: r.dueAt.getTime() <= now,
    due_at: r.dueAt,
    interval_days: r.intervalDays,
    streak: r.streak,
    last_score_pct: r.lastScorePct,
  })));
}));

router.get('/attempts', ah(async (req, res) => {
  const rows = await prisma.quizAttempt.findMany({
    where: { userId: req.user.id, completedAt: { not: null } }, orderBy: { completedAt: 'asc' },
    select: { id: true, topic: true, difficulty: true, score: true, total: true, completedAt: true },
  });
  res.json(rows);
}));

export default router;
