// Pilot kit: in-app feedback and pilot consent.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { prisma } from '../src/db.js';
import { createApp } from '../src/app.js';
import { resetDb, makeUser } from './helpers.js';

const app = createApp();
beforeEach(async () => { await resetDb(); });
afterAll(async () => { await prisma.$disconnect(); });

describe('feedback', () => {
  it('is anonymous by default and stored encrypted', async () => {
    const s = await makeUser();
    const res = await request(app).post('/api/feedback').set(s.auth)
      .send({ kind: 'bug', rating: 4, message: 'The quiz timer is confusing', page: '/quizzes' });
    expect(res.status).toBe(201);
    const [row] = await prisma.feedback.findMany();
    expect(row.userId).toBeNull();
    expect(row.role).toBe('STUDENT');
    expect(row.page).toBe('/quizzes');
    expect(row.message).not.toContain('quiz timer');
    expect(row.message.startsWith('enc:v1:')).toBe(true);
  });

  it('links to the person only with contactOk, appears in their export, and is deleted with the account', async () => {
    const s = await makeUser();
    await request(app).post('/api/feedback').set(s.auth).send({ kind: 'idea', message: 'Please add dark charts', contactOk: true }).expect(201);
    await request(app).post('/api/feedback').set(s.auth).send({ kind: 'praise', message: 'Love the roadmap' }).expect(201);
    const exp = await request(app).get('/api/users/me/export').set(s.auth);
    expect(exp.body.feedback).toHaveLength(1);
    expect(exp.body.feedback[0].message).toBe('Please add dark charts');
    await request(app).delete('/api/users/me').set(s.auth).send({ password: 'password123', confirm: 'DELETE' }).expect(200);
    const left = await prisma.feedback.findMany();
    expect(left).toHaveLength(1);           // only the anonymous one stays
    expect(left[0].userId).toBeNull();
  });

  it('validates input and needs a login', async () => {
    const s = await makeUser();
    expect((await request(app).post('/api/feedback').set(s.auth).send({ kind: 'spam', message: 'hello there' })).status).toBe(400);
    expect((await request(app).post('/api/feedback').set(s.auth).send({ kind: 'bug', message: 'x' })).status).toBe(400);
    expect((await request(app).post('/api/feedback').set(s.auth).send({ kind: 'bug', message: 'hello', page: '/x?token=abc' })).status).toBe(400);
    expect((await request(app).post('/api/feedback').send({ kind: 'bug', message: 'hello there' })).status).toBe(401);
  });
});

describe('pilot consent', () => {
  it('starts unasked, can be given and withdrawn', async () => {
    const s = await makeUser();
    const me = await request(app).get('/api/auth/me').set(s.auth);
    expect(me.body.pilot).toEqual({ active: false, consent: null, consentAt: null });
    const yes = await request(app).patch('/api/users/profile').set(s.auth).send({ pilotConsent: true });
    expect(yes.body.user.pilot.consent).toBe(true);
    expect(yes.body.user.pilot.consentAt).toBeTruthy();
    const no = await request(app).patch('/api/users/profile').set(s.auth).send({ pilotConsent: false });
    expect(no.body.user.pilot.consent).toBe(false);
  });
});
