// Stage B: cookie sessions, logout everywhere, password reset, email verify,
// consent, data export and account deletion.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.mock('../src/services/ai.js', () => ({
  callAi: vi.fn(async (path) => {
    if (path === '/ai/wellbeing/analyze') return { wbi_score: 20, band: 'Green', is_crisis: false, safety_eval: { is_crisis: false } };
    if (path === '/ai/roadmap') return { skill: 'Python', phases: [] };
    throw new Error('no stub');
  }),
  callAiOr: vi.fn(async (_p, _b, fallback) => fallback),
}));

const { prisma } = await import('../src/db.js');
const { outbox } = await import('../src/services/mail.js');
const { app, resetDb, makeUser } = await import('./helpers.js');

const CSRF = { 'X-Requested-With': 'skillnova' };
const linkToken = (mail) => new URL(mail.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');

/** A browser-like client that keeps cookies. */
async function loggedInAgent(email, password = 'password123') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return agent;
}

beforeEach(async () => {
  await resetDb();
  outbox.length = 0;
});
afterAll(async () => { await prisma.$disconnect(); });

describe('cookie session', () => {
  it('logs in with an httpOnly cookie and never returns the token in the body', async () => {
    const { user } = await makeUser({ email: 'c1@test.edu' });
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ email: 'c1@test.edu', password: 'password123' });
    expect(res.body.token).toBeUndefined();
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/sn_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\/api/);
    expect((await agent.get('/api/auth/me')).body.id).toBe(user.id);
  });

  it('blocks cookie requests that change data without the security header (CSRF)', async () => {
    await makeUser({ email: 'c2@test.edu' });
    const agent = await loggedInAgent('c2@test.edu');
    expect((await agent.post('/api/roadmaps').send({ skill: 'Go' })).status).toBe(403);
    expect((await agent.post('/api/roadmaps').set(CSRF).send({ skill: 'Go' })).status).toBe(201);
    // Reading is fine without it
    expect((await agent.get('/api/roadmaps')).status).toBe(200);
  });

  it('logout clears the cookie', async () => {
    await makeUser({ email: 'c3@test.edu' });
    const agent = await loggedInAgent('c3@test.edu');
    const res = await agent.post('/api/auth/logout');
    expect(res.headers['set-cookie'][0]).toMatch(/sn_session=;/);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('logout-all ends every other session too', async () => {
    await makeUser({ email: 'c4@test.edu' });
    const laptop = await loggedInAgent('c4@test.edu');
    const phone = await loggedInAgent('c4@test.edu');
    expect((await laptop.post('/api/auth/logout-all').set(CSRF)).status).toBe(200);
    expect((await phone.get('/api/auth/me')).status).toBe(401);
    expect((await laptop.get('/api/auth/me')).status).toBe(401);
  });

  it('allows the web app origin with credentials, not other websites', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:3000');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(ok.headers['access-control-allow-credentials']).toBe('true');
    const evil = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('forgot / reset password', () => {
  it('sends a one-time link that changes the password and logs out old sessions', async () => {
    await makeUser({ email: 'r1@test.edu', name: 'Riya' });
    const oldSession = await loggedInAgent('r1@test.edu');

    const ask = await request(app).post('/api/auth/forgot-password').send({ email: 'R1@test.edu' });
    expect(ask.status).toBe(200);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe('r1@test.edu');
    expect(outbox[0].text).toContain('http://app.test/reset-password?token=');
    const token = linkToken(outbox[0]);

    const reset = await request(app).post('/api/auth/reset-password').send({ token, password: 'brandnew123' });
    expect(reset.status).toBe(200);

    expect((await oldSession.get('/api/auth/me')).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'r1@test.edu', password: 'password123' })).status).toBe(401);
    await loggedInAgent('r1@test.edu', 'brandnew123');

    // The same link cannot be used twice
    expect((await request(app).post('/api/auth/reset-password').send({ token, password: 'another123' })).status).toBe(400);
  });

  it('gives the same answer for unknown emails and sends nothing', async () => {
    await makeUser({ email: 'known@test.edu' });
    const known = await request(app).post('/api/auth/forgot-password').send({ email: 'known@test.edu' });
    const unknown = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@test.edu' });
    expect(unknown.status).toBe(200);
    expect(unknown.body.message).toBe(known.body.message);
    expect(outbox).toHaveLength(1);
  });

  it('a newer link cancels the older one, and expired links fail', async () => {
    await makeUser({ email: 'r2@test.edu' });
    await request(app).post('/api/auth/forgot-password').send({ email: 'r2@test.edu' });
    await request(app).post('/api/auth/forgot-password').send({ email: 'r2@test.edu' });
    const [first, second] = outbox.map(linkToken);
    expect((await request(app).post('/api/auth/reset-password').send({ token: first, password: 'brandnew123' })).status).toBe(400);

    await prisma.authToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await request(app).post('/api/auth/reset-password').send({ token: second, password: 'brandnew123' })).status).toBe(400);
  });

  it('stores only a hash of the token', async () => {
    await makeUser({ email: 'r3@test.edu' });
    await request(app).post('/api/auth/forgot-password').send({ email: 'r3@test.edu' });
    const row = await prisma.authToken.findFirst();
    expect(row.tokenHash).not.toBe(linkToken(outbox[0]));
    expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('rejects a weak new password', async () => {
    const res = await request(app).post('/api/auth/reset-password').send({ token: 'x'.repeat(40), password: 'short' });
    expect(res.status).toBe(400);
  });
});

describe('email verification', () => {
  it('sign-up sends a confirmation link that marks the email verified', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({ email: 'v1@test.edu', password: 'password123' });
    expect(reg.body.user.emailVerified).toBe(false);
    expect(outbox[0].subject).toMatch(/Confirm/);

    const ok = await request(app).post('/api/auth/verify-email').send({ token: linkToken(outbox[0]) });
    expect(ok.status).toBe(200);
    expect((await agent.get('/api/auth/me')).body.emailVerified).toBe(true);
  });

  it('can resend the link while logged in', async () => {
    await makeUser({ email: 'v2@test.edu' });
    const agent = await loggedInAgent('v2@test.edu');
    expect((await agent.post('/api/auth/resend-verification').set(CSRF)).status).toBe(200);
    expect(outbox).toHaveLength(1);
  });

  it('escapes the name in the email HTML', async () => {
    const { templates } = await import('../src/services/mail.js');
    expect(templates.verifyEmail('<script>x</script>', 'http://a').html).not.toContain('<script>');
  });
});

describe('settings: password, consent, my data', () => {
  it('changes the password with the current one; other devices are logged out', async () => {
    await makeUser({ email: 's1@test.edu' });
    const here = await loggedInAgent('s1@test.edu');
    const other = await loggedInAgent('s1@test.edu');
    expect((await here.post('/api/users/password').set(CSRF).send({ currentPassword: 'wrong', newPassword: 'brandnew123' })).status).toBe(400);
    expect((await here.post('/api/users/password').set(CSRF).send({ currentPassword: 'password123', newPassword: 'brandnew123' })).status).toBe(200);
    expect((await here.get('/api/auth/me')).status).toBe(200);
    expect((await other.get('/api/auth/me')).status).toBe(401);
  });

  it('saves consent with the date', async () => {
    await makeUser({ email: 's2@test.edu' });
    const agent = await loggedInAgent('s2@test.edu');
    const res = await agent.patch('/api/users/profile').set(CSRF).send({ consent: { counsellorShare: true } });
    expect(res.body.user.consent.counsellorShare).toBe(true);
    expect(res.body.user.consent.updatedAt).toBeTruthy();
  });

  it('does not save check-ins when wellbeing saving is turned off', async () => {
    const { user } = await makeUser({ email: 's3@test.edu' });
    const agent = await loggedInAgent('s3@test.edu');
    await agent.patch('/api/users/profile').set(CSRF).send({ consent: { wellbeing: false } });
    const res = await agent.post('/api/wellbeing/analyze').set(CSRF).send({ mood_rating: 3 });
    expect(res.body.saved).toBe(false);
    expect(await prisma.checkIn.count({ where: { userId: user.id } })).toBe(0);
  });

  it('exports all my data, without the password hash or other people', async () => {
    const { user } = await makeUser({ email: 's4@test.edu' });
    await makeUser({ email: 'someone-else@test.edu' });
    const agent = await loggedInAgent('s4@test.edu');
    await agent.post('/api/wellbeing/analyze').set(CSRF).send({ mood_rating: 4, journal_text: 'good day' });
    const res = await agent.get('/api/users/me/export');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="skillnova-my-data-/);
    expect(res.body.profile.id).toBe(user.id);
    expect(res.body.wellbeingCheckIns).toHaveLength(1);
    expect(res.body.wellbeingCheckIns[0].journal_text).toBe('good day');
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/passwordHash|\$2[aby]\$/);
    expect(text).not.toContain('someone-else');
  });

  it('deletes the account and all its data after password + DELETE', async () => {
    const { user } = await makeUser({ email: 's5@test.edu' });
    const agent = await loggedInAgent('s5@test.edu');
    await agent.post('/api/wellbeing/analyze').set(CSRF).send({ mood_rating: 3 });
    expect((await agent.delete('/api/users/me').set(CSRF).send({ password: 'password123', confirm: 'delete' })).status).toBe(400);
    expect((await agent.delete('/api/users/me').set(CSRF).send({ password: 'wrong', confirm: 'DELETE' })).status).toBe(400);
    expect((await agent.delete('/api/users/me').set(CSRF).send({ password: 'password123', confirm: 'DELETE' })).status).toBe(200);
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await prisma.checkIn.count({ where: { userId: user.id } })).toBe(0);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('the only counsellor cannot delete their account', async () => {
    await makeUser({ email: 'only-c@test.edu', role: 'COUNSELLOR' });
    const agent = await loggedInAgent('only-c@test.edu');
    const res = await agent.delete('/api/users/me').set(CSRF).send({ password: 'password123', confirm: 'DELETE' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/only counsellor/);
  });
});

describe('session check', () => {
  it('answers 200 with user null when logged out or the cookie is bad', async () => {
    expect((await request(app).get('/api/auth/session')).body).toEqual({ user: null });
    const bad = await request(app).get('/api/auth/session').set('Cookie', 'sn_session=garbage');
    expect(bad.status).toBe(200);
    expect(bad.body.user).toBeNull();
  });
  it('returns the user when logged in', async () => {
    await makeUser({ email: 'sess@test.edu' });
    const agent = await loggedInAgent('sess@test.edu');
    expect((await agent.get('/api/auth/session')).body.user.email).toBe('sess@test.edu');
  });
});
