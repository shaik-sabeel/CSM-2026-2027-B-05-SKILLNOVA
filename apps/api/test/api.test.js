import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Replace the Python AI service with a stub so these tests only test the API.
const aiStub = vi.hoisted(() => ({ handlers: {} }));
vi.mock('../src/services/ai.js', () => ({
  callAi: vi.fn(async (path, body) => {
    const h = aiStub.handlers[path];
    if (!h) throw new Error(`no stub for ${path}`);
    return h(body);
  }),
  callAiOr: vi.fn(async (path, body, fallback) => {
    const h = aiStub.handlers[path];
    return h ? h(body) : fallback;
  }),
}));

const { prisma } = await import('../src/db.js');
const { api, resetDb, makeUser, fakeRoadmap, fakeAnalysis } = await import('./helpers.js');

beforeEach(async () => {
  await resetDb();
  aiStub.handlers = {
    '/ai/roadmap': (b) => fakeRoadmap(b.skill),
    '/ai/wellbeing/analyze': (b) => (/want to die/i.test(b.journal_text || '')
      ? fakeAnalysis({ band: 'Red', crisis: true, wbi: 80 })
      : fakeAnalysis()),
    '/ai/resume/analyze': () => ({ ats_score: 75, jd_match_percent: 60 }),
    '/ai/interview/evaluate': () => ({ overall_score: 70 }),
  };
});
afterAll(async () => { await prisma.$disconnect(); });

describe('auth', () => {
  it('registers a student even if the browser asks for counsellor', async () => {
    const res = await api().post('/api/auth/register')
      .send({ email: 'Jane.Doe@Test.edu', password: 'password123', role: 'counsellor' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('student');
    expect(res.body.user.name).toBe('Jane Doe');
    expect(res.body.user.email).toBe('jane.doe@test.edu');
    expect(res.body.token).toBeUndefined(); // the session is an httpOnly cookie, never in the body
    expect(res.headers['set-cookie'][0]).toMatch(/sn_session=.*HttpOnly/);
  });

  it('rejects short passwords, bad emails and duplicates', async () => {
    expect((await api().post('/api/auth/register').send({ email: 'a@b.co', password: 'short' })).status).toBe(400);
    expect((await api().post('/api/auth/register').send({ email: 'nope', password: 'password123' })).status).toBe(400);
    await api().post('/api/auth/register').send({ email: 'a@b.co', password: 'password123' });
    expect((await api().post('/api/auth/register').send({ email: 'A@B.co', password: 'password123' })).status).toBe(409);
  });

  it('logs in case-insensitively and hides which part was wrong', async () => {
    await api().post('/api/auth/register').send({ email: 'x@test.edu', password: 'password123' });
    expect((await api().post('/api/auth/login').send({ email: 'X@test.edu', password: 'password123' })).status).toBe(200);
    const wrongPw = await api().post('/api/auth/login').send({ email: 'x@test.edu', password: 'bad' });
    const noUser = await api().post('/api/auth/login').send({ email: 'y@test.edu', password: 'bad' });
    expect(wrongPw.status).toBe(401);
    expect(noUser.body.error).toBe(wrongPw.body.error);
  });

  it('returns 400 (not 500) for an empty or broken login body', async () => {
    expect((await api().post('/api/auth/login').send({})).status).toBe(400);
    const broken = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(broken.status).toBe(400);
  });

  it('needs a valid token for everything except auth', async () => {
    expect((await api().get('/api/dashboard/summary')).status).toBe(401);
    expect((await api().get('/api/roadmaps').set('Authorization', 'Bearer junk')).status).toBe(401);
  });

  it('rejects the token of a deleted account', async () => {
    const { user, auth } = await makeUser();
    await prisma.user.delete({ where: { id: user.id } });
    expect((await api().get('/api/auth/me').set(auth)).status).toBe(401);
  });
});

describe('roles', () => {
  it('only counsellors can read cohort data', async () => {
    const student = await makeUser();
    const counsellor = await makeUser({ role: 'COUNSELLOR' });
    expect((await api().get('/api/counsellor/cohort').set(student.auth)).status).toBe(403);
    expect((await api().get('/api/counsellor/cohort').set(counsellor.auth)).status).toBe(200);
  });
});

describe('roadmaps', () => {
  it('creates, saves progress, and keeps other users out', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const created = await api().post('/api/roadmaps').set(a.auth).send({ skill: 'Python' });
    expect(created.status).toBe(201);
    const id = created.body.id;

    const tick = await api().patch(`/api/roadmaps/${id}/topics/t1`).set(a.auth).send({ status: 'completed' });
    expect(tick.body.roadmap.completion_percentage).toBe(50);
    expect(tick.body.roadmap.completed_hours).toBe(4);

    const list = await api().get('/api/roadmaps').set(a.auth);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].phases[0].topics[0].status).toBe('completed');

    expect((await api().patch(`/api/roadmaps/${id}/topics/t2`).set(b.auth).send({})).status).toBe(404);
    expect((await api().get('/api/roadmaps').set(b.auth)).body).toHaveLength(0);
  });

  it('only accepts a project that the phase offers', async () => {
    const a = await makeUser();
    const { body } = await api().post('/api/roadmaps').set(a.auth).send({ skill: 'Go' });
    const url = `/api/roadmaps/${body.id}/phases/1/select-project`;
    expect((await api().patch(url).set(a.auth).send({ project_id: 'p1-a' })).status).toBe(200);
    expect((await api().patch(url).set(a.auth).send({ project_id: 'made-up' })).status).toBe(400);
  });
});

describe('wellbeing', () => {
  it('saves check-ins and flags crisis journals', async () => {
    const { user, auth } = await makeUser();
    const res = await api().post('/api/wellbeing/analyze').set(auth)
      .send({ assessment_answers: [1, 1, 1, 1, 1, 1], mood_rating: 2, journal_text: 'I want to die' });
    expect(res.status).toBe(200);
    expect(res.body.band).toBe('Red');
    const saved = await prisma.checkIn.findMany({ where: { userId: user.id } });
    expect(saved).toHaveLength(1);
    expect(saved[0].isCrisis).toBe(true);
  });

  it('validates answers', async () => {
    const { auth } = await makeUser();
    const res = await api().post('/api/wellbeing/analyze').set(auth).send({ assessment_answers: [9, 1] });
    expect(res.status).toBe(400);
  });
});

describe('counsellor cohort', () => {
  it('hides the band breakdown below 5 students and shows only consented alerts', async () => {
    const counsellor = await makeUser({ role: 'COUNSELLOR' });
    const agreed = await makeUser({ name: 'Agreed', consentCounsellorShare: true });
    const private_ = await makeUser({ name: 'Private' });
    for (const s of [agreed, private_]) {
      await api().post('/api/wellbeing/analyze').set(s.auth).send({ journal_text: 'I want to die' });
    }
    const res = await api().get('/api/counsellor/cohort').set(counsellor.auth);
    expect(res.body.wellbeing_bands).toBeNull();
    expect(res.body.assessed_students).toBe(2);
    expect(res.body.consented_alerts.map(a => a.userName)).toEqual(['Agreed']);
  });

  it('counts each student once (latest check-in) and shows bands from 5 students', async () => {
    const counsellor = await makeUser({ role: 'COUNSELLOR' });
    for (let i = 0; i < 5; i++) {
      const s = await makeUser();
      await api().post('/api/wellbeing/analyze').set(s.auth).send({ journal_text: 'I want to die' });
      await api().post('/api/wellbeing/analyze').set(s.auth).send({ journal_text: 'fine today' });
    }
    const res = await api().get('/api/counsellor/cohort').set(counsellor.auth);
    expect(res.body.wellbeing_bands).toEqual({ Green: 5, Amber: 0, Red: 0 });
  });
});

describe('career tools', () => {
  it('stores resume score and interview results used by the dashboard', async () => {
    const { user, auth } = await makeUser();
    await api().post('/api/resume/analyze').set(auth).send({ resume_text: 'x'.repeat(40) });
    await api().post('/api/interview/evaluate').set(auth).send({ question: 'Q', answer_text: 'A' });
    const u = await prisma.user.findUnique({ where: { id: user.id } });
    expect(u.resumeScore).toBe(75);
    expect(await prisma.interviewResult.count({ where: { userId: user.id } })).toBe(1);
  });

});

describe('gamification', () => {
  it('uses at most one freeze per day and never goes below zero', async () => {
    const { auth } = await makeUser();
    const first = await api().post('/api/gamification/use-freeze').set(auth);
    const second = await api().post('/api/gamification/use-freeze').set(auth);
    expect(first.body.restDayCredits).toBe(1);
    expect(second.body.restDayCredits).toBe(1);
  });
});

describe('uploads', () => {
  it('too-large bodies get a clear 413, not a 500', async () => {
    const { auth } = await makeUser();
    const big = Buffer.alloc(11 * 1024 * 1024, 1);
    const audio = await api().post('/api/interview/transcribe').set(auth).set('Content-Type', 'audio/webm').send(big);
    expect(audio.status).toBe(413);
    const json = await api().post('/api/tutor/chat').set(auth).set('Content-Type', 'application/json')
      .send(JSON.stringify({ query: 'x'.repeat(300 * 1024) }));
    expect(json.status).toBe(413);
  });
});
