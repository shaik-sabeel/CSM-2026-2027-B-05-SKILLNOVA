// Login attempts are limited (5 per minute by default). Uses a low limit of 3 here.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

process.env.AUTH_RATE_LIMIT = '3';
const { prisma } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { resetDb, makeUser } = await import('./helpers.js');

const app = createApp();
beforeAll(async () => { await resetDb(); await makeUser({ email: 'rl@test.edu' }); });
afterAll(async () => { await prisma.$disconnect(); });

describe('login rate limit', () => {
  it('does not count successful logins', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await request(app).post('/api/auth/login').send({ email: 'rl@test.edu', password: 'password123' })).status).toBe(200);
    }
  });

  it('blocks the 4th wrong attempt for the same email, but not other emails', async () => {
    for (let i = 0; i < 3; i++) {
      expect((await request(app).post('/api/auth/login').send({ email: 'rl@test.edu', password: 'bad' })).status).toBe(401);
    }
    const blocked = await request(app).post('/api/auth/login').send({ email: 'rl@test.edu', password: 'password123' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/Too many attempts/);

    // Someone else on the same Wi-Fi can still log in
    expect((await request(app).post('/api/auth/login').send({ email: 'other@test.edu', password: 'bad' })).status).toBe(401);
  });
});

describe('security headers and AI budget', () => {
  it('sends helmet security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
