// The shared AI budget per student.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

process.env.AI_RATE_LIMIT = '3';
vi.mock('../src/services/ai.js', () => ({ callAi: vi.fn(async () => ({ answer: 'ok', citations: [] })), callAiOr: vi.fn() }));
const { prisma } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { resetDb, makeUser } = await import('./helpers.js');
const app = createApp();
let a; let b;
beforeAll(async () => { await resetDb(); a = await makeUser(); b = await makeUser(); });
afterAll(async () => { await prisma.$disconnect(); });

describe('AI budget', () => {
  it('blocks a student after the limit, across AI features, but not other students', async () => {
    for (let i = 0; i < 3; i++) expect((await request(app).post('/api/tutor/chat').set(a.auth).send({ query: 'x' })).status).toBe(200);
    const blocked = await request(app).post('/api/mental-guru/chat').set(a.auth).send({ query: 'x' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/AI features a lot/);
    expect((await request(app).post('/api/tutor/chat').set(b.auth).send({ query: 'x' })).status).toBe(200);
    // non-AI routes are not affected
    expect((await request(app).get('/api/roadmaps').set(a.auth)).status).toBe(200);
  });
});
