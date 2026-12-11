// Counsellor alert queue.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const ai = vi.hoisted(() => ({ crisis: true, source: 'journal' }));
vi.mock('../src/services/ai.js', () => ({
  callAi: vi.fn(async (path) => {
    if (path === '/ai/wellbeing/analyze') {
      const d = ai.source === 'phq9' ? { phq9_item9: true } : { rule_engine: ai.crisis };
      return { wbi_score: ai.crisis ? 80 : 20, band: ai.crisis ? 'Red' : 'Green', is_crisis: ai.crisis, safety_eval: { is_crisis: ai.crisis, detectors_triggered: d } };
    }
    if (path === '/ai/mental-guru/chat') return { is_crisis: ai.crisis, response: 'ok' };
    throw new Error('no stub');
  }),
  callAiOr: vi.fn(async (_p, _b, f) => f),
}));

const { prisma } = await import('../src/db.js');
const { api, resetDb, makeUser } = await import('./helpers.js');

beforeEach(async () => { await resetDb(); ai.crisis = true; ai.source = 'journal'; });
afterAll(async () => { await prisma.$disconnect(); });

const checkIn = (auth) => api().post('/api/wellbeing/analyze').set(auth).send({ journal_text: 'x' });

describe('counsellor alerts', () => {
  it('a consenting student in crisis creates one alert; a second signal within 24 h is merged', async () => {
    const s = await makeUser({ name: 'Ravi', consentCounsellorShare: true });
    const c = await makeUser({ role: 'COUNSELLOR' });
    await checkIn(s.auth);
    await checkIn(s.auth);
    const list = (await api().get('/api/counsellor/alerts').set(c.auth)).body;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ student: { name: 'Ravi' }, source: 'journal', status: 'NEW', signals: 2, overdue: false });
  });

  it('students who did not agree are only counted, never named', async () => {
    const s = await makeUser({ name: 'Private' });
    const c = await makeUser({ role: 'COUNSELLOR' });
    await checkIn(s.auth);
    expect((await api().get('/api/counsellor/alerts').set(c.auth)).body).toHaveLength(0);
    expect((await api().get('/api/counsellor/cohort').set(c.auth)).body.anonymous_signals_30d).toBe(1);
  });

  it('alerts even when "save my check-ins" is off; PHQ-9 item 9 and the Guru chat also alert', async () => {
    const s = await makeUser({ consentCounsellorShare: true });
    await prisma.user.update({ where: { id: s.user.id }, data: { consentWellbeing: false } });
    const c = await makeUser({ role: 'COUNSELLOR' });
    ai.source = 'phq9';
    await checkIn(s.auth);
    expect(await prisma.checkIn.count()).toBe(0);
    let list = (await api().get('/api/counsellor/alerts').set(c.auth)).body;
    expect(list[0].source).toBe('phq9');
    await prisma.alert.updateMany({ data: { status: 'RESOLVED' } });
    await api().post('/api/mental-guru/chat').set(s.auth).send({ query: 'hi' });
    list = (await api().get('/api/counsellor/alerts').set(c.auth)).body;
    expect(list.map(a => a.source)).toEqual(['guru']);
  });

  it('no alert when there is no crisis', async () => {
    ai.crisis = false;
    const s = await makeUser({ consentCounsellorShare: true });
    await checkIn(s.auth);
    expect(await prisma.alert.count()).toBe(0);
  });

  it('counsellors move status, add notes and follow-ups; everything is in the history', async () => {
    const s = await makeUser({ consentCounsellorShare: true });
    const c = await makeUser({ role: 'COUNSELLOR', name: 'Dr. Rao' });
    await checkIn(s.auth);
    const [a] = (await api().get('/api/counsellor/alerts').set(c.auth)).body;
    await api().patch(`/api/counsellor/alerts/${a.id}`).set(c.auth).send({ status: 'CONTACTED', followUpAt: '2027-01-05' });
    await api().post(`/api/counsellor/alerts/${a.id}/notes`).set(c.auth).send({ text: 'Called, safe, meeting tomorrow' });
    const d = (await api().get(`/api/counsellor/alerts/${a.id}`).set(c.auth)).body;
    expect(d.status).toBe('CONTACTED');
    expect(d.notes.map(n => n.kind)).toEqual(['signal', 'status', 'follow_up', 'note']);
    expect(d.notes[3]).toMatchObject({ author: 'Dr. Rao', text: 'Called, safe, meeting tomorrow' });
    expect(d.recent_checkins[0]).toEqual({ date: expect.any(String), band: 'Red', wbi: 80 });
    expect(JSON.stringify(d)).not.toMatch(/journal_text|"x"/);
    const resolved = (await api().patch(`/api/counsellor/alerts/${a.id}`).set(c.auth).send({ status: 'RESOLVED' })).body;
    expect(resolved.resolved_at).toBeTruthy();
    expect((await api().get('/api/counsellor/alerts').set(c.auth)).body).toHaveLength(0);
    expect((await api().get('/api/counsellor/alerts?status=all').set(c.auth)).body).toHaveLength(1);
  });

  it('a new signal after the counsellor started handling puts the alert back to New', async () => {
    const s = await makeUser({ consentCounsellorShare: true });
    const c = await makeUser({ role: 'COUNSELLOR' });
    await checkIn(s.auth);
    const [a] = (await api().get('/api/counsellor/alerts').set(c.auth)).body;
    await api().patch(`/api/counsellor/alerts/${a.id}`).set(c.auth).send({ status: 'IN_PROGRESS' });
    await checkIn(s.auth);
    expect((await api().get(`/api/counsellor/alerts/${a.id}`).set(c.auth)).body.status).toBe('NEW');
  });

  it('new alerts untouched for 24 h are overdue and listed first', async () => {
    const s1 = await makeUser({ consentCounsellorShare: true, name: 'Old' });
    const s2 = await makeUser({ consentCounsellorShare: true, name: 'Fresh' });
    const c = await makeUser({ role: 'COUNSELLOR' });
    await checkIn(s1.auth);
    await prisma.alert.updateMany({ data: { lastSignalAt: new Date(Date.now() - 25 * 3600000) } });
    await checkIn(s2.auth);
    const list = (await api().get('/api/counsellor/alerts').set(c.auth)).body;
    expect(list.map(a => [a.student.name, a.overdue])).toEqual([['Old', true], ['Fresh', false]]);
    expect((await api().get('/api/counsellor/cohort').set(c.auth)).body).toMatchObject({ open_alerts: 2, overdue_alerts: 1 });
  });

  it('turning sharing off later hides the name; students cannot use these routes', async () => {
    const s = await makeUser({ consentCounsellorShare: true, name: 'Meera' });
    const c = await makeUser({ role: 'COUNSELLOR' });
    await checkIn(s.auth);
    await prisma.user.update({ where: { id: s.user.id }, data: { consentCounsellorShare: false } });
    const [a] = (await api().get('/api/counsellor/alerts').set(c.auth)).body;
    expect(a.student).toEqual({ id: null, name: 'Student (sharing turned off)', email: null });
    expect((await api().get(`/api/counsellor/alerts/${a.id}`).set(c.auth)).body.recent_checkins).toEqual([]);
    expect((await api().get('/api/counsellor/alerts').set(s.auth)).status).toBe(403);
    expect((await api().patch(`/api/counsellor/alerts/${a.id}`).set(s.auth).send({ status: 'RESOLVED' })).status).toBe(403);
  });
});

describe('mental guru consent', () => {
  it('sends use_ai only when the student agreed', async () => {
    const { callAi } = await import('../src/services/ai.js');
    ai.crisis = false;
    const s = await makeUser();
    await api().post('/api/mental-guru/chat').set(s.auth).send({ query: 'hi' });
    expect(callAi.mock.calls.at(-1)[1].use_ai).toBe(false);
    const saved = await api().patch('/api/users/profile').set(s.auth).send({ consent: { guruAi: true } });
    expect(saved.body.user.consent.guruAi).toBe(true);
    await api().post('/api/mental-guru/chat').set(s.auth).send({ query: 'hi', history: [{ from: 'student', text: 'earlier' }] });
    expect(callAi.mock.calls.at(-1)[1]).toMatchObject({ use_ai: true, history: [{ from: 'student', text: 'earlier' }] });
  });
});
