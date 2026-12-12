// Appointments, student <-> counsellor chat, and encryption at rest.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const ai = vi.hoisted(() => ({ crisis: false }));
vi.mock('../src/services/ai.js', () => ({
  callAi: vi.fn(async () => ({ wbi_score: 20, band: 'Green', is_crisis: false, safety_eval: { is_crisis: false } })),
  callAiOr: vi.fn(async (path) => (path === '/ai/safety/check' ? { is_crisis: ai.crisis, helplines: ai.crisis ? [{ number: '14416' }] : [] } : null)),
}));

const { prisma } = await import('../src/db.js');
const { outbox } = await import('../src/services/mail.js');
const { api, resetDb, makeUser } = await import('./helpers.js');
const { decryptText, encryptText } = await import('../src/lib/crypto.js');

beforeEach(async () => { await resetDb(); outbox.length = 0; ai.crisis = false; });
afterAll(async () => { await prisma.$disconnect(); });

const tomorrow = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10);

async function setup() {
  const c = await makeUser({ role: 'COUNSELLOR', name: 'Dr. Rao' });
  const s = await makeUser({ name: 'Asha' });
  const made = await api().post('/api/counsellor/slots').set(c.auth).send({ date: tomorrow(), start: '10:00', count: 3, durationMin: 30, mode: 'online', location: 'https://meet.example/abc' });
  expect(made.body).toEqual({ created: 3, skipped: 0 });
  return { c, s };
}

describe('encryption helper', () => {
  it('round-trips, is random per call, and leaves old plain text readable', () => {
    const a = encryptText('I feel low');
    expect(a).toMatch(/^enc:v1:/);
    expect(encryptText('I feel low')).not.toBe(a);
    expect(decryptText(a)).toBe('I feel low');
    expect(decryptText('old plain text')).toBe('old plain text');
    expect(decryptText(a.slice(0, -4) + 'AAAA')).toBe('[This text could not be decrypted]');
  });
});

describe('appointments', () => {
  it('counsellor adds back-to-back slots; a student books one and both get an email', async () => {
    const { s } = await setup();
    const slots = (await api().get('/api/support/appointments/slots').set(s.auth)).body;
    expect(slots).toHaveLength(3);
    expect(new Date(slots[1].starts_at) - new Date(slots[0].starts_at)).toBe(30 * 60000);
    expect(slots[0]).not.toHaveProperty('location'); // the link is only for the student who books
    const booked = await api().post('/api/support/appointments').set(s.auth).send({ slotId: slots[0].id, reason: 'Exam stress' });
    expect(booked.status).toBe(201);
    expect(booked.body.location).toBe('https://meet.example/abc');
    expect(outbox.map(m => m.subject)).toEqual([expect.stringMatching(/^Counselling session booked/), expect.stringMatching(/^New booking/)]);
    expect((await api().get('/api/support/appointments/slots').set(s.auth)).body).toHaveLength(2);
    const raw = await prisma.appointment.findFirst();
    expect(raw.reason).toMatch(/^enc:v1:/);
  });

  it('two students cannot book the same slot; max 2 upcoming bookings', async () => {
    const { s } = await setup();
    const other = await makeUser();
    const [a, b, c3] = (await api().get('/api/support/appointments/slots').set(s.auth)).body;
    await api().post('/api/support/appointments').set(s.auth).send({ slotId: a.id });
    expect((await api().post('/api/support/appointments').set(other.auth).send({ slotId: a.id })).status).toBe(409);
    await api().post('/api/support/appointments').set(s.auth).send({ slotId: b.id });
    const third = await api().post('/api/support/appointments').set(s.auth).send({ slotId: c3.id });
    expect(third.status).toBe(400);
    expect(third.body.error).toMatch(/2 upcoming/);
  });

  it('cancelling frees the slot and tells the counsellor; the counsellor sees bookings with the reason', async () => {
    const { c, s } = await setup();
    const [slot] = (await api().get('/api/support/appointments/slots').set(s.auth)).body;
    const booking = (await api().post('/api/support/appointments').set(s.auth).send({ slotId: slot.id, reason: 'Sleep problems' })).body;
    const mine = (await api().get('/api/counsellor/slots').set(c.auth)).body;
    expect(mine[0].appointment).toMatchObject({ reason: 'Sleep problems', student: { name: 'Asha' } });
    expect((await api().delete(`/api/counsellor/slots/${slot.id}`).set(c.auth)).status).toBe(400); // booked
    outbox.length = 0;
    expect((await api().delete(`/api/support/appointments/${booking.id}`).set(s.auth)).status).toBe(200);
    expect(outbox[0].subject).toMatch(/^Booking cancelled/);
    expect((await api().get('/api/support/appointments/slots').set(s.auth)).body).toHaveLength(3);
  });

  it('only students book; only counsellors add slots; slots must be in the future', async () => {
    const { c, s } = await setup();
    expect((await api().get('/api/support/appointments/slots').set(c.auth)).status).toBe(403);
    expect((await api().post('/api/counsellor/slots').set(s.auth).send({ date: tomorrow(), start: '10:00' })).status).toBe(403);
    expect((await api().post('/api/counsellor/slots').set(c.auth).send({ date: '2020-01-01', start: '10:00' })).status).toBe(400);
    expect((await api().post('/api/counsellor/slots').set(c.auth).send({ date: tomorrow(), start: '25:00' })).status).toBe(400);
  });
});

describe('chat', () => {
  it('student writes, counsellor sees unread + preview, replies; messages are encrypted in the database', async () => {
    const c = await makeUser({ role: 'COUNSELLOR', name: 'Dr. Rao' });
    const s = await makeUser({ name: 'Asha' });
    expect((await api().get('/api/support/chat').set(s.auth)).body).toEqual({ messages: [] });
    await api().post('/api/support/chat').set(s.auth).send({ body: 'Can we talk about exam anxiety?' });
    const list = (await api().get('/api/counsellor/conversations').set(c.auth)).body;
    expect(list[0]).toMatchObject({ student: { name: 'Asha' }, unread: 1, preview: 'Can we talk about exam anxiety?' });
    const thread = (await api().get(`/api/counsellor/conversations/${list[0].id}`).set(c.auth)).body;
    expect(thread.messages[0].body).toBe('Can we talk about exam anxiety?');
    expect((await api().get('/api/counsellor/conversations').set(c.auth)).body[0].unread).toBe(0);
    await api().post(`/api/counsellor/conversations/${list[0].id}/messages`).set(c.auth).send({ body: 'Of course. Tomorrow 10am?' });
    const mine = (await api().get('/api/support/chat').set(s.auth)).body.messages;
    expect(mine.map(m => [m.from_student, m.body])).toEqual([[true, 'Can we talk about exam anxiety?'], [false, 'Of course. Tomorrow 10am?']]);
    expect(mine[1].sender).toBe('Dr. Rao');
    const raw = await prisma.message.findMany();
    expect(raw.every(m => m.body.startsWith('enc:v1:'))).toBe(true);
    expect(JSON.stringify(raw)).not.toContain('exam anxiety');
  });

  it('a crisis message shows helplines and raises a named alert', async () => {
    ai.crisis = true;
    const c = await makeUser({ role: 'COUNSELLOR' });
    const s = await makeUser({ name: 'Kiran' }); // no general sharing consent: they wrote to the counsellors themselves
    const res = await api().post('/api/support/chat').set(s.auth).send({ body: 'I do not want to live' });
    expect(res.body.safety.helplines[0].number).toBe('14416');
    const alerts = (await api().get('/api/counsellor/alerts').set(c.auth)).body;
    expect(alerts[0]).toMatchObject({ source: 'chat', student: { name: 'Kiran' } });
  });

  it('students cannot read the counsellor list; counsellors cannot use the student chat', async () => {
    const c = await makeUser({ role: 'COUNSELLOR' });
    const s = await makeUser();
    expect((await api().get('/api/counsellor/conversations').set(s.auth)).status).toBe(403);
    expect((await api().post('/api/support/chat').set(c.auth).send({ body: 'hi' })).status).toBe(403);
  });
});

describe('journal encryption', () => {
  it('journal text is encrypted in the database but readable by its owner', async () => {
    const s = await makeUser();
    await api().post('/api/wellbeing/analyze').set(s.auth).send({ journal_text: 'My private thoughts' });
    expect((await prisma.checkIn.findFirst()).journalText).toMatch(/^enc:v1:/);
    expect((await api().get('/api/checkins').set(s.auth)).body[0].journal_text).toBe('My private thoughts');
    expect((await api().get('/api/users/me/export').set(s.auth)).body.wellbeingCheckIns[0].journal_text).toBe('My private thoughts');
  });
});
