import { afterAll, beforeEach, describe, expect, it } from 'vitest';

const { prisma } = await import('../src/db.js');
const { api, resetDb, makeUser } = await import('./helpers.js');

beforeEach(async () => { await resetDb(); });
afterAll(async () => { await prisma.$disconnect(); });

const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();

describe('job tracker', () => {
  it('creates, moves through stages (records applied date), edits and deletes', async () => {
    const { auth } = await makeUser();
    const made = await api().post('/api/applications').set(auth).send({ company: 'Infosys', role: 'SDE Intern', kind: 'internship' });
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({ status: 'WISHLIST', appliedAt: null });
    const moved = await api().patch(`/api/applications/${made.body.id}`).set(auth).send({ status: 'APPLIED' });
    expect(moved.body.appliedAt).toBeTruthy();
    const again = await api().patch(`/api/applications/${made.body.id}`).set(auth).send({ status: 'INTERVIEW', notes: 'Round 2 on Monday' });
    expect(again.body.appliedAt).toBe(moved.body.appliedAt);
    expect((await api().get('/api/applications').set(auth)).body).toHaveLength(1);
    expect((await api().delete(`/api/applications/${made.body.id}`).set(auth)).status).toBe(200);
    expect((await api().get('/api/applications').set(auth)).body).toHaveLength(0);
  });

  it('validates input', async () => {
    const { auth } = await makeUser();
    const post = (b) => api().post('/api/applications').set(auth).send({ company: 'TCS', role: 'Dev', ...b });
    expect((await post({ company: '' })).status).toBe(400);
    expect((await post({ status: 'HIRED' })).status).toBe(400);
    expect((await post({ link: 'javascript:alert(1)' })).status).toBe(400);
    expect((await post({ deadline: 'next week' })).status).toBe(400);
    expect((await post({ link: 'https://careers.tcs.com', deadline: '2027-01-15' })).status).toBe(201);
  });

  it('keeps students apart', async () => {
    const a = await makeUser();
    const b = await makeUser();
    const made = (await api().post('/api/applications').set(a.auth).send({ company: 'Wipro', role: 'Dev' })).body;
    expect((await api().patch(`/api/applications/${made.id}`).set(b.auth).send({ status: 'OFFER' })).status).toBe(404);
    expect((await api().delete(`/api/applications/${made.id}`).set(b.auth)).status).toBe(404);
    expect((await api().get('/api/applications').set(b.auth)).body).toHaveLength(0);
  });

  it('summary counts stages and lists deadlines in the next 7 days', async () => {
    const { auth } = await makeUser();
    const add = (b) => api().post('/api/applications').set(auth).send({ company: 'X', role: 'Y', ...b });
    await add({ deadline: inDays(2) });
    await add({ deadline: inDays(20) });
    await add({ status: 'OFFER', deadline: inDays(1) });
    const s = (await api().get('/api/applications/summary').set(auth)).body;
    expect(s.total).toBe(3);
    expect(s.by_status).toMatchObject({ WISHLIST: 2, OFFER: 1 });
    expect(s.upcoming_deadlines).toHaveLength(1);
  });
});
