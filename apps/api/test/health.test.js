// Health checks and privacy-safe logging.
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { prisma } from '../src/db.js';
import { createApp } from '../src/app.js';
import { routeShape } from '../src/lib/monitoring.js';

const app = createApp();
afterAll(async () => { await prisma.$disconnect(); });

describe('health', () => {
  it('liveness needs no login', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('readiness checks the database and reports the AI service as degraded when it is down', async () => {
    const res = await request(app).get('/api/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.db).toBe(true);
    expect(res.body.ai.ok).toBe(false); // nothing listens on the test AI URL
    expect(res.body.status).toBe('degraded');
    expect(JSON.stringify(res.body)).not.toMatch(/key|secret|password/i);
  });
});

describe('log privacy', () => {
  it('strips ids and query strings from routes', () => {
    expect(routeShape('/api/roadmaps/cm4x1abcdefghijklmnopqrstu/topics/42?q=secret')).toBe('/api/roadmaps/:id/topics/:id');
    expect(routeShape('/api/counsellor/alerts/3f2b8c1e-1234-4abc-9def-0123456789ab')).toBe('/api/counsellor/alerts/:id');
    expect(routeShape('/api/wellbeing/history')).toBe('/api/wellbeing/history');
  });
});
