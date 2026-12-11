import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/ai.js', () => ({
  callAi: vi.fn(),
  callAiOr: vi.fn(async (path, body, fallback) => (path === '/ai/readiness/predict' ? { readiness_score: 0, inputs: body } : fallback)),
}));

const { prisma } = await import('../src/db.js');
const { api, resetDb, makeUser } = await import('./helpers.js');
const { streakFrom, dayKey } = await import('../src/services/progress.js');

beforeEach(async () => { await resetDb(); });
afterAll(async () => { await prisma.$disconnect(); });

const daysAgo = (n) => new Date(Date.now() - n * 86400000);

describe('streak', () => {
  it('counts consecutive active days ending today or yesterday', () => {
    const now = new Date('2026-12-11T10:00:00+05:30');
    const d = (n) => dayKey(new Date(now.getTime() - n * 86400000));
    expect(streakFrom([d(0), d(1), d(2), d(4)], now)).toBe(3);
    expect(streakFrom([d(1), d(2)], now)).toBe(2); // not lost before studying today
    expect(streakFrom([d(2), d(3)], now)).toBe(0);
    expect(streakFrom([], now)).toBe(0);
  });
});

describe('dashboard progress', () => {
  it('a new student gets zeros and helpful first steps', async () => {
    const { auth } = await makeUser();
    const s = (await api().get('/api/dashboard/summary').set(auth)).body;
    expect(s.progress).toMatchObject({ streak: 0, active_days_last_14: 0, coding: { solved: 0, total: 30 }, resume: null });
    expect(s.next_steps.map(n => n.kind)).toEqual(['roadmap', 'resume', 'interview', 'coding']);
  });

  it('uses real activity: streak, mastery parts, consistency, due revisions and deadlines', async () => {
    const { user, auth } = await makeUser();
    // quiz today and yesterday (80% and 60% on two topics), one solved problem, a resume check, a deadline in 2 days
    for (const [n, topic, score] of [[0, 'os', 4], [1, 'dbms', 3]]) {
      await prisma.quizAttempt.create({ data: { userId: user.id, topic, topicKey: topic, total: 5, score, completedAt: daysAgo(n), createdAt: daysAgo(n) } });
    }
    await prisma.topicReview.create({ data: { userId: user.id, topicKey: 'dbms', topic: 'DBMS', dueAt: daysAgo(0.1) } });
    await prisma.codingSubmission.create({ data: { userId: user.id, problemId: 'two-sum', language: 'python', passed: 5, total: 5, solved: true, code: 'x' } });
    await prisma.resumeAnalysis.create({ data: { userId: user.id, atsScore: 72, jdMatch: 50, result: {} } });
    await prisma.jobApplication.create({ data: { userId: user.id, company: 'Zoho', role: 'Intern', deadline: new Date(Date.now() + 2 * 86400000) } });

    const s = (await api().get('/api/dashboard/summary').set(auth)).body;
    expect(s.progress.streak).toBe(2);
    expect(s.gamification.streak).toBe(2);
    expect(s.progress.quizzes).toMatchObject({ topics: 2, avg_pct: 70, due_revisions: ['DBMS'] });
    expect(s.progress.coding.solved).toBe(1);
    // mastery only over started parts: quiz 70% (0.3) and coding 3% (0.2) -> (21 + 0.6)/0.5 = 43
    expect(s.readiness.inputs).toMatchObject({ skill_mastery: 43, resume_score: 72, study_consistency: 14 });
    expect(s.next_steps[0]).toMatchObject({ kind: 'deadline', tab: 'applications' });
    expect(s.next_steps[1]).toMatchObject({ kind: 'revision', tab: 'quizzes' });
  });
});
