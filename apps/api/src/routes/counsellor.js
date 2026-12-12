// Counsellor area (mounted behind requireAuth + requireRole('COUNSELLOR')).
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { config } from '../config.js';
import { OVERDUE_MS, sourceLabel } from '../services/alerts.js';
import { decryptText, encryptText } from '../lib/crypto.js';
import { sendMail } from '../services/mail.js';
import { messageOut, when } from './support.js';
import { notify } from '../services/notify.js';

const router = Router();
const STATUS_LABEL = { NEW: 'New', CONTACTED: 'Contacted', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved' };

const listSchema = z.object({ status: z.enum(['open', 'NEW', 'CONTACTED', 'IN_PROGRESS', 'RESOLVED', 'all']).default('open') });
const updateSchema = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'IN_PROGRESS', 'RESOLVED']).optional(),
  followUpAt: z.union([z.string().datetime(), z.string().date(), z.null()]).optional(),
}).refine(v => v.status !== undefined || v.followUpAt !== undefined, 'nothing to change');
const noteSchema = z.object({ text: z.string().trim().min(1, 'write a note').max(2000) });

/** Overdue: still New more than 24 h after the last signal, or the follow-up date has passed. */
function overdue(a, now = Date.now()) {
  if (a.status === 'RESOLVED') return false;
  if (a.status === 'NEW' && now - a.lastSignalAt.getTime() > OVERDUE_MS) return true;
  return !!(a.followUpAt && a.followUpAt.getTime() < now);
}

function present(a) {
  // A student who later turned sharing off stays anonymous here.
  // (Chat alerts: the student wrote to the counsellors themselves, so they are already known there.)
  const shared = a.student.consentCounsellorShare || a.source === 'chat';
  return {
    id: a.id,
    student: shared ? { id: a.student.id, name: a.student.name, email: a.student.email } : { id: null, name: 'Student (sharing turned off)', email: null },
    source: a.source,
    source_label: sourceLabel(a.source),
    band: a.band,
    status: a.status,
    status_label: STATUS_LABEL[a.status],
    signals: a.signals,
    created_at: a.createdAt,
    last_signal_at: a.lastSignalAt,
    follow_up_at: a.followUpAt,
    resolved_at: a.resolvedAt,
    overdue: overdue(a),
  };
}

const withStudent = { student: { select: { id: true, name: true, email: true, consentCounsellorShare: true } } };

router.get('/cohort', ah(async (_req, res) => {
  const studentCount = await prisma.user.count({ where: { role: 'STUDENT' } });

  // Each student's latest check-in only, so one person checking in ten times
  // is not counted as ten students.
  const latest = await prisma.checkIn.findMany({
    where: { user: { role: 'STUDENT' } },
    distinct: ['userId'],
    orderBy: [{ userId: 'asc' }, { createdAt: 'desc' }],
    select: { band: true },
  });
  const bands = { Green: 0, Amber: 0, Red: 0 };
  for (const c of latest) bands[c.band]++;
  const meetsK = latest.length >= config.kAnonymity;

  const since = new Date(Date.now() - 30 * 86400000);
  const [open, anonymous] = await Promise.all([
    prisma.alert.findMany({ where: { status: { not: 'RESOLVED' } }, include: withStudent, orderBy: { lastSignalAt: 'desc' }, take: 100 }),
    prisma.anonymousSignal.count({ where: { createdAt: { gte: since } } }),
  ]);

  res.json({
    cohort_total: studentCount,
    assessed_students: latest.length,
    k_anonymity_threshold: config.kAnonymity,
    k_anonymity_met: meetsK,
    // Below the threshold the breakdown could identify people, so it is withheld.
    wellbeing_bands: meetsK ? bands : null,
    open_alerts: open.length,
    overdue_alerts: open.filter(a => overdue(a)).length,
    anonymous_signals_30d: anonymous,
    // Older screens read this list.
    consented_alerts: open.map(present).map(a => ({ id: a.id, userName: a.student.name, date: a.created_at, band: a.band, support_triggered: true })),
  });
}));

router.get('/alerts', validate(listSchema, 'query'), ah(async (req, res) => {
  const { status } = req.query;
  const where = status === 'all' ? {} : status === 'open' ? { status: { not: 'RESOLVED' } } : { status };
  const rows = await prisma.alert.findMany({ where, include: withStudent, orderBy: { lastSignalAt: 'desc' }, take: 200 });
  // Overdue first, then New, then the rest by latest signal.
  const order = { NEW: 0, CONTACTED: 1, IN_PROGRESS: 2, RESOLVED: 3 };
  res.json(rows.map(present).sort((a, b) => (b.overdue - a.overdue) || (order[a.status] - order[b.status]) || (new Date(b.last_signal_at) - new Date(a.last_signal_at))));
}));

async function getAlert(id) {
  const a = await prisma.alert.findUnique({ where: { id }, include: withStudent });
  if (!a) throw new HttpError(404, 'Alert not found.');
  return a;
}

router.get('/alerts/:id', ah(async (req, res) => {
  const a = await getAlert(req.params.id);
  const [notes, recent] = await Promise.all([
    prisma.alertNote.findMany({ where: { alertId: a.id }, orderBy: { createdAt: 'asc' }, include: { author: { select: { name: true } } } }),
    // Bands and dates only: the journal text is never shown to counsellors.
    a.student.consentCounsellorShare
      ? prisma.checkIn.findMany({ where: { userId: a.studentId }, orderBy: { createdAt: 'desc' }, take: 10, select: { createdAt: true, band: true, wbiScore: true } })
      : [],
  ]);
  res.json({
    ...present(a),
    notes: notes.map(n => ({ id: n.id, kind: n.kind, text: n.text, author: n.author?.name || 'System', created_at: n.createdAt })),
    recent_checkins: recent.map(c => ({ date: c.createdAt, band: c.band, wbi: c.wbiScore })),
  });
}));

router.patch('/alerts/:id', validate(updateSchema), ah(async (req, res) => {
  const a = await getAlert(req.params.id);
  const data = {};
  const history = [];
  if (req.body.status && req.body.status !== a.status) {
    data.status = req.body.status;
    data.resolvedAt = req.body.status === 'RESOLVED' ? new Date() : null;
    history.push({ kind: 'status', text: `Status: ${STATUS_LABEL[a.status]} → ${STATUS_LABEL[req.body.status]}` });
  }
  if (req.body.followUpAt !== undefined) {
    data.followUpAt = req.body.followUpAt ? new Date(req.body.followUpAt) : null;
    history.push({ kind: 'follow_up', text: data.followUpAt ? `Follow-up set for ${data.followUpAt.toISOString().slice(0, 10)}` : 'Follow-up date removed' });
  }
  const [updated] = await prisma.$transaction([
    prisma.alert.update({ where: { id: a.id }, data, include: withStudent }),
    ...history.map(h => prisma.alertNote.create({ data: { alertId: a.id, authorId: req.user.id, ...h } })),
  ]);
  res.json(present(updated));
}));

router.post('/alerts/:id/notes', validate(noteSchema), ah(async (req, res) => {
  const a = await getAlert(req.params.id);
  const n = await prisma.alertNote.create({ data: { alertId: a.id, authorId: req.user.id, kind: 'note', text: req.body.text } });
  res.status(201).json({ id: n.id, kind: n.kind, text: n.text, author: req.user.name, created_at: n.createdAt });
}));

/* ------------------------- Slots & appointments ------------------------- */

const TZ_OFFSET = process.env.APP_TZ_OFFSET || '+05:30';
const slotsSchema = z.object({
  date: z.string().date('use a date like 2027-01-15'),
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use a time like 10:30'),
  count: z.number().int().min(1).max(12).default(1),
  durationMin: z.number().int().min(15).max(120).default(30),
  mode: z.enum(['in_person', 'online']).default('in_person'),
  location: z.string().trim().max(300).optional(),
});
const apptSchema = z.object({ status: z.enum(['COMPLETED', 'NO_SHOW']) });

router.get('/slots', ah(async (req, res) => {
  const slots = await prisma.counsellorSlot.findMany({
    where: { counsellorId: req.user.id, startsAt: { gte: new Date(Date.now() - 7 * 86400000) } },
    include: { appointment: { include: { student: { select: { name: true, email: true } } } } },
    orderBy: { startsAt: 'asc' },
  });
  res.json(slots.map(s => ({
    id: s.id, starts_at: s.startsAt, ends_at: s.endsAt, mode: s.mode, location: s.location,
    appointment: s.appointment && {
      id: s.appointment.id, status: s.appointment.status, reason: decryptText(s.appointment.reason),
      student: s.appointment.student,
    },
  })));
}));

// Add 1-12 back-to-back slots, e.g. 10:00, 10:30, 11:00 (times in the college time zone).
router.post('/slots', validate(slotsSchema), ah(async (req, res) => {
  const { date, start, count, durationMin, mode, location } = req.body;
  const first = new Date(`${date}T${start}:00${TZ_OFFSET}`);
  if (first < new Date()) throw new HttpError(400, 'Choose a time in the future.');
  const rows = Array.from({ length: count }, (_, i) => {
    const startsAt = new Date(first.getTime() + i * durationMin * 60000);
    return { counsellorId: req.user.id, startsAt, endsAt: new Date(startsAt.getTime() + durationMin * 60000), mode, location: location || null };
  });
  const made = await prisma.counsellorSlot.createMany({ data: rows, skipDuplicates: true });
  res.status(201).json({ created: made.count, skipped: rows.length - made.count });
}));

router.delete('/slots/:id', ah(async (req, res) => {
  const slot = await prisma.counsellorSlot.findFirst({ where: { id: req.params.id, counsellorId: req.user.id }, include: { appointment: true } });
  if (!slot) throw new HttpError(404, 'Slot not found.');
  if (slot.appointment) throw new HttpError(400, 'A student booked this time. Cancel the booking first.');
  await prisma.counsellorSlot.delete({ where: { id: slot.id } });
  res.json({ message: 'Slot removed.' });
}));

async function ownAppointment(counsellorId, id) {
  const a = await prisma.appointment.findFirst({ where: { id, slot: { counsellorId } }, include: { slot: true, student: true } });
  if (!a) throw new HttpError(404, 'Booking not found.');
  return a;
}

router.patch('/appointments/:id', validate(apptSchema), ah(async (req, res) => {
  const a = await ownAppointment(req.user.id, req.params.id);
  if (a.slot.startsAt > new Date()) throw new HttpError(400, 'You can mark a session only after it has started.');
  const u = await prisma.appointment.update({ where: { id: a.id }, data: { status: req.body.status } });
  res.json({ id: u.id, status: u.status });
}));

router.delete('/appointments/:id', ah(async (req, res) => {
  const a = await ownAppointment(req.user.id, req.params.id);
  await prisma.appointment.delete({ where: { id: a.id } });
  await sendMail({
    to: a.student.email,
    subject: `Your counselling session on ${when(a.slot.startsAt)} was cancelled`,
    text: `Hi ${a.student.name},\n\nSorry, the counsellor had to cancel your session on ${when(a.slot.startsAt)}. Please book another time in Skill Nova, or send a message in the counsellor chat.\n\nIf you need help right now, call Tele-MANAS 14416 (24/7, free).`,
  });
  await notify([a.studentId], { kind: 'booking', title: `Your session on ${when(a.slot.startsAt)} was cancelled`, body: 'Please book another time or send a message.', link: '/wellbeing' });
  res.json({ message: 'Booking cancelled; the student was told by email.' });
}));

/* ---------------------------------- Chat ---------------------------------- */

const replySchema = z.object({ body: z.string().trim().min(1, 'write a message').max(2000) });

router.get('/conversations', ah(async (_req, res) => {
  const convs = await prisma.conversation.findMany({
    orderBy: { lastMessageAt: 'desc' }, take: 100,
    include: {
      student: { select: { id: true, name: true, email: true } },
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      _count: { select: { messages: { where: { fromStudent: true, readAt: null } } } },
    },
  });
  res.json(convs.map(c => ({
    id: c.id, student: c.student, last_message_at: c.lastMessageAt, unread: c._count.messages,
    preview: c.messages[0] ? decryptText(c.messages[0].body).slice(0, 90) : '',
  })));
}));

router.get('/conversations/:id', ah(async (req, res) => {
  const conv = await prisma.conversation.findUnique({ where: { id: req.params.id }, include: { student: { select: { name: true, email: true } } } });
  if (!conv) throw new HttpError(404, 'Conversation not found.');
  const messages = await prisma.message.findMany({ where: { conversationId: conv.id }, orderBy: { createdAt: 'asc' }, take: 300, include: { sender: { select: { name: true } } } });
  await prisma.message.updateMany({ where: { conversationId: conv.id, fromStudent: true, readAt: null }, data: { readAt: new Date() } });
  res.json({ id: conv.id, student: conv.student, messages: messages.map(messageOut) });
}));

router.post('/conversations/:id/messages', validate(replySchema), ah(async (req, res) => {
  const conv = await prisma.conversation.findUnique({ where: { id: req.params.id } });
  if (!conv) throw new HttpError(404, 'Conversation not found.');
  const [msg] = await prisma.$transaction([
    prisma.message.create({
      data: { conversationId: conv.id, senderId: req.user.id, fromStudent: false, body: encryptText(req.body.body) },
      include: { sender: { select: { name: true } } },
    }),
    prisma.conversation.update({ where: { id: conv.id }, data: { lastMessageAt: new Date() } }),
  ]);
  await notify([conv.studentId], { kind: 'chat', title: `${req.user.name} replied to your message`, link: '/wellbeing', skipIfUnread: true });
  res.status(201).json(messageOut(msg));
}));

export default router;
