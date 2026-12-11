// Wellbeing-aware study load: suggestion from the latest check-in, apply, undo.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/ai.js', () => ({
  callAi: vi.fn(async (path, body) => {
    if (path === '/ai/roadmap') return { skill: 'Python', phases: [{ phase_num: 1, topics: [{ id: 't1', est_hours: 10, status: 'completed' }] }] };
    if (path === '/ai/planner/replan') {
      const f = { normal: 1, lighter: 0.7, rest: 0.5 }[body.mode];
      const phases = body.roadmap.phases.map(p => ({ ...p, topics: p.topics.map(t => ({ ...t, base_hours: t.base_hours ?? t.est_hours, est_hours: Math.round((t.base_hours ?? t.est_hours) * f) })) }));
      return { ...body.roadmap, phases, load_mode: body.mode, adjustment_reason: body.mode === 'normal' ? null : `because ${body.wbi_band}` };
    }
    throw new Error('no stub ' + path);
  }),
  callAiOr: vi.fn(async (_p, _b, f) => f),
}));

const { prisma } = await import('../src/db.js');
const { api, resetDb, makeUser } = await import('./helpers.js');

beforeEach(async () => { await resetDb(); });
afterAll(async () => { await prisma.$disconnect(); });

async function withRoadmap() {
  const s = await makeUser();
  const rm = (await api().post('/api/roadmaps').set(s.auth).send({ skill: 'Python' })).body;
  return { ...s, rm };
}
const band = (userId, b, ago = 0) => prisma.checkIn.create({ data: { userId, moodRating: 3, wbiScore: 50, band: b, analysis: {}, createdAt: new Date(Date.now() - ago) } });

describe('study load', () => {
  it('suggests a lighter plan after an Amber check-in, applies it, and can go back to normal', async () => {
    const { user, auth, rm } = await withRoadmap();
    expect((await api().get(`/api/roadmaps/${rm.id}/load`).set(auth)).body.suggestion).toBeNull();
    await band(user.id, 'Amber');
    const load = (await api().get(`/api/roadmaps/${rm.id}/load`).set(auth)).body;
    expect(load).toMatchObject({ current_mode: 'normal', suggestion: { band: 'Amber', mode: 'lighter' } });

    const lighter = (await api().post('/api/planner/replan').set(auth).send({ roadmap: { id: rm.id }, mode: 'auto' })).body;
    expect(lighter.load_mode).toBe('lighter');
    expect(lighter.phases[0].topics[0]).toMatchObject({ est_hours: 7, status: 'completed' });
    expect(lighter.completion_percentage).toBe(100);
    expect((await api().get(`/api/roadmaps/${rm.id}/load`).set(auth)).body.suggestion).toBeNull();

    const normal = (await api().post('/api/planner/replan').set(auth).send({ roadmap: { id: rm.id }, mode: 'normal' })).body;
    expect(normal.phases[0].topics[0].est_hours).toBe(10);
  });

  it('old check-ins (over 7 days) do not drive the plan', async () => {
    const { user, auth, rm } = await withRoadmap();
    await band(user.id, 'Red', 8 * 86400000);
    expect((await api().get(`/api/roadmaps/${rm.id}/load`).set(auth)).body.suggestion).toBeNull();
    const auto = await api().post('/api/planner/replan').set(auth).send({ roadmap: { id: rm.id }, mode: 'auto' });
    expect(auto.status).toBe(400);
    expect(auto.body.error).toMatch(/last 7 days/);
  });

  it("cannot change another student's plan", async () => {
    const { rm } = await withRoadmap();
    const other = await makeUser();
    expect((await api().post('/api/planner/replan').set(other.auth).send({ roadmap: { id: rm.id }, mode: 'rest' })).status).toBe(404);
  });
});
