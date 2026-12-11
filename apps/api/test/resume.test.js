import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/ai.js', () => ({
  callAi: vi.fn(async () => ({})),
  callAiOr: vi.fn(async (_p, _b, f) => f),
  forwardAudio: vi.fn(),
  forwardRaw: vi.fn(async (_path, buf) => ({ text: `got ${buf.length} bytes`, pages: 1 })),
}));

const { prisma } = await import('../src/db.js');
const { api, resetDb, makeUser } = await import('./helpers.js');

beforeEach(async () => { await resetDb(); });
afterAll(async () => { await prisma.$disconnect(); });

describe('resume builder and PDF upload', () => {
  it('saves and loads the resume profile, with defaults for missing parts', async () => {
    const { auth } = await makeUser();
    expect((await api().get('/api/resume/profile').set(auth)).body).toBeNull();
    const saved = await api().put('/api/resume/profile').set(auth).send({
      name: 'Asha Rao', email: 'asha@college.edu',
      projects: [{ name: 'Skill Nova', tech: 'React, FastAPI', bullets: ['Built the tutor'] }],
    });
    expect(saved.status).toBe(200);
    const got = (await api().get('/api/resume/profile').set(auth)).body;
    expect(got).toMatchObject({ name: 'Asha Rao', education: [], projects: [{ name: 'Skill Nova', link: '', bullets: ['Built the tutor'] }] });
  });

  it('limits sizes (no 50 projects)', async () => {
    const { auth } = await makeUser();
    const many = Array.from({ length: 6 }, () => ({ name: 'p' }));
    expect((await api().put('/api/resume/profile').set(auth).send({ projects: many })).status).toBe(400);
  });

  it('forwards an uploaded PDF and refuses other types', async () => {
    const { auth } = await makeUser();
    const pdf = Buffer.from('%PDF-1.4 test');
    const ok = await api().post('/api/resume/parse-pdf').set(auth).set('Content-Type', 'application/pdf').send(pdf);
    expect(ok.body.text).toBe(`got ${pdf.length} bytes`);
    const txt = await api().post('/api/resume/parse-pdf').set(auth).set('Content-Type', 'text/plain').send('hi');
    expect(txt.status).toBe(400);
  });

  it('is included in "download my data" and deleted with the account', async () => {
    const { user, auth } = await makeUser();
    await api().put('/api/resume/profile').set(auth).send({ name: 'Asha' });
    expect((await api().get('/api/users/me/export').set(auth)).body.resumeBuilder.name).toBe('Asha');
    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.resumeProfile.count()).toBe(0);
  });
});
