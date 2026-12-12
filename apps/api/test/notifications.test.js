// Notifications: bell, events, reminders (no duplicates), preferences.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/ai.js', () => ({
  callAi: vi.fn(async () => ({ wbi_score: 80, band: 'Red', is_crisis: true, safety_eval: { is_crisis: true, detectors_triggered: { rule_engine: true } } })),
  callAiOr: vi.fn(async () => ({ is_crisis: false })),
}));

const { prisma } = await import('../src/db.js');
const { outbox } = await import('../src/services/mail.js');
const { api, resetDb, makeUser } = await import('./helpers.js');
const { runReminders } = await import('../src/services/notify.js');

beforeEach(async () => { await resetDb(); outbox.length = 0; });
afterAll(async () => { await prisma.$disconnect(); });

const bell = async (auth) => (await api().get('/api/notifications').set(auth)).body;
const H = 3600000;

describe('notifications', () => {
  it('a new crisis alert notifies every counsellor (email has no student details)', async () => {
    const s = await makeUser({ name: 'Asha', consentCounsellorShare: true });
    const c1 = await makeUser({ role: 'COUNSELLOR' });
    const c2 = await makeUser({ role: 'COUNSELLOR' });
    await api().post('/api/wellbeing/analyze').set(s.auth).send({ journal_text: 'x' });
    for (const c of [c1, c2]) expect((await bell(c.auth)).items[0]).toMatchObject({ kind: 'alert', link: '/counsellor', read: false });
    expect(outbox.filter(m => /crisis alert/.test(m.subject))).toHaveLength(2);
    expect(JSON.stringify(outbox)).not.toContain('Asha');
  });

  it('chat: one unread note per sender, not one per message; reply notifies the student', async () => {
    const c = await makeUser({ role: 'COUNSELLOR', name: 'Dr. Rao' });
    const s = await makeUser({ name: 'Ravi' });
    for (let i = 0; i < 3; i++) await api().post('/api/support/chat').set(s.auth).send({ body: `msg ${i}` });
    let b = await bell(c.auth);
    expect(b.unread).toBe(1);
    expect(b.items[0].title).toBe('New message from Ravi');
    const conv = (await api().get('/api/counsellor/conversations').set(c.auth)).body[0];
    await api().post(`/api/counsellor/conversations/${conv.id}/messages`).set(c.auth).send({ body: 'hello' });
    expect((await bell(s.auth)).items[0].title).toBe('Dr. Rao replied to your message');
    // mark read
    await api().post('/api/notifications/read').set(c.auth).send({ all: true });
    b = await bell(c.auth);
    expect(b.unread).toBe(0);
  });

  it('reminders: session 24 h and 1 h before, deadline, revision - each only once', async () => {
    const c = await makeUser({ role: 'COUNSELLOR' });
    const s = await makeUser();
    const slot = await prisma.counsellorSlot.create({ data: { counsellorId: c.user.id, startsAt: new Date(Date.now() + 20 * H), endsAt: new Date(Date.now() + 20.5 * H) } });
    await prisma.appointment.create({ data: { slotId: slot.id, studentId: s.user.id } });
    await prisma.jobApplication.create({ data: { userId: s.user.id, company: 'Zoho', role: 'Intern', deadline: new Date(Date.now() + 30 * H) } });
    await prisma.topicReview.create({ data: { userId: s.user.id, topicKey: 'os', topic: 'OS', dueAt: new Date(Date.now() - H) } });

    expect(await runReminders()).toBe(4); // 24h x2 (student+counsellor), deadline, revision
    expect(await runReminders()).toBe(0); // nothing twice
    // 1 hour before: one more reminder each
    expect(await runReminders(new Date(Date.now() + 19.5 * H))).toBeGreaterThanOrEqual(2);
    const titles = (await bell(s.auth)).items.map(i => i.title);
    expect(titles.some(t => /session is tomorrow/.test(t))).toBe(true);
    expect(titles.some(t => /in about 1 hour/.test(t))).toBe(true);
    expect(titles.some(t => /Deadline soon: Zoho/.test(t))).toBe(true);
    expect(titles.some(t => /Time to revise: OS/.test(t))).toBe(true);
  });

  it('respects "email reminders off" and the optional check-in nudge', async () => {
    const s = await makeUser();
    await api().patch('/api/users/profile').set(s.auth).send({ notifications: { emailReminders: false, checkinReminders: true } });
    await prisma.jobApplication.create({ data: { userId: s.user.id, company: 'TCS', role: 'Dev', deadline: new Date(Date.now() + 10 * H) } });
    await runReminders();
    expect(outbox).toHaveLength(0);
    const kinds = (await bell(s.auth)).items.map(i => i.kind);
    expect(kinds).toEqual(expect.arrayContaining(['deadline', 'checkin']));
    expect((await api().get('/api/auth/me').set(s.auth)).body.notifications).toEqual({ emailReminders: false, checkinReminders: true });
  });

  it('overdue crisis alerts remind counsellors once', async () => {
    const s = await makeUser({ consentCounsellorShare: true });
    const c = await makeUser({ role: 'COUNSELLOR' });
    await prisma.alert.create({ data: { studentId: s.user.id, source: 'journal', lastSignalAt: new Date(Date.now() - 25 * H) } });
    await runReminders();
    await runReminders();
    expect((await bell(c.auth)).items.filter(i => /overdue/.test(i.title))).toHaveLength(1);
  });

  it('only your own notifications', async () => {
    const a = await makeUser();
    const b = await makeUser();
    await prisma.notification.create({ data: { userId: a.user.id, kind: 'x', title: 'secret' } });
    const n = await prisma.notification.findFirst();
    expect((await api().post('/api/notifications/read').set(b.auth).send({ ids: [n.id] })).body.marked).toBe(0);
    expect((await bell(b.auth)).items).toHaveLength(0);
  });
});
