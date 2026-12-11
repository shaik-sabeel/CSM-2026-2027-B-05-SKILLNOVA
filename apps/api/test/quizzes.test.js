// Quizzes: bank reuse, no answers before grading, server grading, adaptive level, spaced revision.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const ai = vi.hoisted(() => ({ calls: 0, mode: 'ai' }));
vi.mock('../src/services/ai.js', () => ({
  callAi: vi.fn(async (path, body) => {
    if (path !== '/ai/quiz/generate') throw new Error('no stub');
    ai.calls++;
    const n = ai.calls;
    return {
      generated_by: ai.mode,
      questions: Array.from({ length: body.count }, (_, i) => ({
        question: `${body.topic} ${body.difficulty} question ${n}.${i}`,
        options: ['right', 'wrong 1', 'wrong 2', 'wrong 3'], answer: 0, explanation: 'because',
      })),
    };
  }),
  callAiOr: vi.fn(async (_p, _b, f) => f),
}));

const { prisma } = await import('../src/db.js');
const { api, resetDb, makeUser } = await import('./helpers.js');
const { nextReview } = await import('../src/routes/quizzes.js');

beforeEach(async () => { await resetDb(); ai.calls = 0; ai.mode = 'ai'; });
afterAll(async () => { await prisma.$disconnect(); });

const start = (auth, body) => api().post('/api/quizzes/start').set(auth).send(body);
const submit = (auth, quiz, pick) => api().post(`/api/quizzes/${quiz.attemptId}/submit`).set(auth)
  .send({ answers: quiz.questions.map((q, i) => ({ questionId: q.id, chosen: pick(i) })) });

describe('quizzes', () => {
  it('starts at beginner, never sends answers, and stores AI questions in the bank', async () => {
    const { auth } = await makeUser();
    const res = await start(auth, { topic: '  Operating   Systems ' });
    expect(res.status).toBe(201);
    expect(res.body.difficulty).toBe('beginner');
    expect(res.body.questions).toHaveLength(5);
    expect(JSON.stringify(res.body.questions)).not.toMatch(/"answer"|explanation/);
    expect(await prisma.quizQuestion.count({ where: { topicKey: 'operating systems' } })).toBe(5);
  });

  it('grades on the server and returns explanations', async () => {
    const { auth } = await makeUser();
    const quiz = (await start(auth, { topic: 'SQL' })).body;
    const res = await submit(auth, quiz, (i) => (i < 4 ? 0 : 2));
    expect(res.body.score).toBe(4);
    expect(res.body.results[4]).toMatchObject({ chosen: 2, correct: false, answer: 0, explanation: 'because' });
    // cannot submit twice
    expect((await submit(auth, quiz, () => 0)).status).toBe(409);
  });

  it('reuses the bank: a second student gets questions without a new AI call', async () => {
    const a = await makeUser();
    const b = await makeUser();
    await start(a.auth, { topic: 'Java', difficulty: 'intermediate' });
    await start(b.auth, { topic: 'java', difficulty: 'intermediate' });
    expect(ai.calls).toBe(1);
  });

  it('gives the same student new questions next time', async () => {
    const { auth } = await makeUser();
    const q1 = (await start(auth, { topic: 'Git', difficulty: 'beginner' })).body;
    await submit(auth, q1, () => 0);
    const q2 = (await start(auth, { topic: 'Git', difficulty: 'beginner' })).body;
    const overlap = q2.questions.filter(q => q1.questions.some(p => p.id === q.id));
    expect(overlap).toHaveLength(0);
  });

  it('suggests a harder level after a high score and an easier one after a low score', async () => {
    const { auth } = await makeUser();
    const q1 = (await start(auth, { topic: 'DSA', difficulty: 'intermediate' })).body;
    expect((await submit(auth, q1, () => 0)).body.recommended_difficulty).toBe('advanced');
    const q2 = (await start(auth, { topic: 'DSA', difficulty: 'auto' })).body;
    expect(q2.difficulty).toBe('advanced');
    // two poor results at advanced -> back down
    await submit(auth, q2, () => 1);
    const q3 = (await start(auth, { topic: 'DSA', difficulty: 'advanced' })).body;
    expect((await submit(auth, q3, () => 1)).body.recommended_difficulty).toBe('intermediate');
  });

  it('schedules revision and lists due topics', async () => {
    const { user, auth } = await makeUser();
    const quiz = (await start(auth, { topic: 'Networks' })).body;
    const res = await submit(auth, quiz, () => 0);
    expect(res.body.next_review_in_days).toBe(2);
    await prisma.topicReview.updateMany({ where: { userId: user.id }, data: { dueAt: new Date(Date.now() - 1000) } });
    const list = (await api().get('/api/quizzes/review').set(auth)).body;
    expect(list).toEqual([expect.objectContaining({ topic: 'Networks', due: true, last_score_pct: 100 })]);
  });

  it('works without AI using built-in questions (not stored in the bank)', async () => {
    ai.mode = 'bank';
    const { auth } = await makeUser();
    const quiz = (await start(auth, { topic: 'Python' })).body;
    expect(quiz.generated_by).toBe('bank');
    expect(await prisma.quizQuestion.count()).toBe(0);
    expect((await submit(auth, quiz, () => 0)).body.score).toBe(quiz.questions.length);
  });

  it("other students cannot submit someone's quiz", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const quiz = (await start(a.auth, { topic: 'OS' })).body;
    expect((await submit(b.auth, quiz, () => 0)).status).toBe(404);
  });
});

describe('revision schedule', () => {
  it('doubles after good scores (max 30 days) and resets after weak ones', () => {
    let s = nextReview(null, 1);
    expect(s.intervalDays).toBe(2);
    for (let i = 0; i < 6; i++) s = nextReview(s, 0.9);
    expect(s.intervalDays).toBe(30);
    expect(nextReview(s, 0.7).intervalDays).toBe(30);
    expect(nextReview(s, 0.4)).toMatchObject({ intervalDays: 1, streak: 0 });
  });
});
