import { afterAll, beforeEach, describe, expect, it } from 'vitest';

const { prisma } = await import('../src/db.js');
const { api, resetDb, makeUser } = await import('./helpers.js');

beforeEach(async () => { await resetDb(); });
afterAll(async () => { await prisma.$disconnect(); });

describe('coding practice', () => {
  it('lists 30 problems and serves one with tests and starter code', async () => {
    const { auth } = await makeUser();
    const list = (await api().get('/api/coding/problems').set(auth)).body;
    expect(list).toHaveLength(30);
    const p = (await api().get('/api/coding/problems/two-sum').set(auth)).body;
    expect(p.starter.python).toContain('def two_sum(nums, target)');
    expect(p.tests[0]).toEqual({ args: [[2, 7, 11, 15], 9], expected: [0, 1] });
    expect((await api().get('/api/coding/problems/nope').set(auth)).status).toBe(404);
  });

  it('records submissions; solved only when every test passed', async () => {
    const { auth } = await makeUser();
    const p = (await api().get('/api/coding/problems/two-sum').set(auth)).body;
    const total = p.tests.length + p.hidden_tests.length;
    const send = (passed) => api().post('/api/coding/submissions').set(auth)
      .send({ problemId: 'two-sum', language: 'python', passed, total, code: 'def two_sum(n, t): pass' });
    expect((await send(total - 1)).body.solved).toBe(false);
    expect((await send(total)).body.solved).toBe(true);
    const list = (await api().get('/api/coding/problems').set(auth)).body;
    expect(list.find(x => x.id === 'two-sum')).toMatchObject({ solved: true, attempts: 2 });
    const progress = (await api().get('/api/coding/progress').set(auth)).body;
    expect(progress).toMatchObject({ total_problems: 30, solved: 1 });
    expect((await api().get('/api/coding/problems/two-sum').set(auth)).body.last_submission.language).toBe('python');
  });

  it('rejects unknown problems, partial test runs and passed > total', async () => {
    const { auth } = await makeUser();
    const post = (b) => api().post('/api/coding/submissions').set(auth).send({ language: 'python', code: 'x', ...b });
    expect((await post({ problemId: 'nope', passed: 1, total: 1 })).status).toBe(400);
    expect((await post({ problemId: 'two-sum', passed: 1, total: 1 })).status).toBe(400);
    expect((await post({ problemId: 'two-sum', passed: 9, total: 5 })).status).toBe(400);
  });
});
