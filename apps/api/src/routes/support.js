// Student side of counselling: booking appointments and the private chat.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';
import { decryptText, encryptText } from '../lib/crypto.js';
import { callAiOr } from '../services/ai.js';
import { recordCrisis } from '../services/alerts.js';
import { sendMail } from '../services/mail.js';
import { counsellorIds, notify } from '../services/notify.js';
import { config } from '../config.js';

const router = Router();
router.use(requireRole('STUDENT'));

export const when = (d) => new Date(d).toLocaleString('en-IN', {
  timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});
export const BOOKING_CUTOFF_MS = 30 * 60 * 1000; // book at least 30 minutes ahead

const bookSchema = z.object({ slotId: z.string().uuid(), reason: z.string().trim().max(500).optional() });
const messageSchema = z.object({ body: z.string().trim().min(1, 'write a message').max(2000) });
const chatLimiter = rateLimit({
  windowMs: 60_000, max: 20, standardHeaders: 'draft-7', legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  handler: (_req, res) => res.status(429).json({ error: 'You are sending messages very fast. Please wait a minute.' }),
});

const slotOut = (s) => ({
  id: s.id, starts_at: s.startsAt, ends_at: s.endsAt, mode: s.mode,
  counsellor: s.counsellor?.name,
});

/* ----------------------------- Appointments ----------------------------- */

router.get('/appointments/slots', ah(async (_req, res) => {
  const slots = await prisma.counsellorSlot.findMany({
    where: { startsAt: { gte: new Date(Date.now() + BOOKING_CUTOFF_MS) }, appointment: null },
    include: { counsellor: { select: { name: true } } },
    orderBy: { startsAt: 'asc' },
    take: 200,
  });
  res.json(slots.map(slotOut));
}));

router.get('/appointments', ah(async (req, res) => {
  const rows = await prisma.appointment.findMany({
    where: { studentId: req.user.id },
    include: { slot: { include: { counsellor: { select: { name: true } } } } },
    orderBy: { slot: { startsAt: 'desc' } },
    take: 50,
  });
  res.json(rows.map(a => ({
    ...slotOut(a.slot),
    // after the slot fields, so the booking id is not overwritten by the slot id
    id: a.id, slot_id: a.slot.id, status: a.status, reason: decryptText(a.reason),
    // The room or meeting link is shown to the student who booked.
    location: a.slot.location,
    upcoming: a.status === 'BOOKED' && a.slot.startsAt > new Date(),
  })));
}));

router.post('/appointments', validate(bookSchema), ah(async (req, res) => {
  const active = await prisma.appointment.count({
    where: { studentId: req.user.id, status: 'BOOKED', slot: { startsAt: { gte: new Date() } } },
  });
  if (active >= 2) throw new HttpError(400, 'You already have 2 upcoming sessions. Cancel one to book another.');

  const slot = await prisma.counsellorSlot.findUnique({ where: { id: req.body.slotId }, include: { counsellor: true } });
  if (!slot || slot.startsAt.getTime() < Date.now() + BOOKING_CUTOFF_MS) throw new HttpError(404, 'This time is no longer available.');

  let appt;
  try {
    // slotId is unique: if two students click at the same moment, only one booking succeeds.
    appt = await prisma.appointment.create({
      data: { slotId: slot.id, studentId: req.user.id, reason: encryptText(req.body.reason || null) },
    });
  } catch (err) {
    if (err.code === 'P2002') throw new HttpError(409, 'Someone just booked this time. Please choose another.');
    throw err;
  }

  const t = when(slot.startsAt);
  await Promise.all([
    sendMail({
      to: req.user.email,
      subject: `Counselling session booked: ${t}`,
      text: `Hi ${req.user.name},\n\nYour session with ${slot.counsellor.name} is booked for ${t} (${slot.mode === 'online' ? 'online' : 'in person'}).\n${slot.location ? `Where: ${slot.location}\n` : ''}\nYou can cancel it in Skill Nova: ${config.appUrl}/wellbeing\n\nIf you need help right now, call Tele-MANAS 14416 (24/7, free).`,
    }),
    sendMail({
      to: slot.counsellor.email,
      subject: `New booking: ${t}`,
      text: `${req.user.name} (${req.user.email}) booked your session on ${t}.\nSee it in Skill Nova: ${config.appUrl}/counsellor`,
    }),
  ]);
  await notify([slot.counsellorId], { kind: 'booking', title: `New booking: ${req.user.name}, ${when(slot.startsAt)}`, link: '/counsellor' });
  res.status(201).json({ ...slotOut(slot), id: appt.id, slot_id: slot.id, location: slot.location, status: appt.status });
}));

// Cancelling frees the time so another student can book it.
router.delete('/appointments/:id', ah(async (req, res) => {
  const appt = await prisma.appointment.findFirst({
    where: { id: req.params.id, studentId: req.user.id, status: 'BOOKED' },
    include: { slot: { include: { counsellor: true } } },
  });
  if (!appt) throw new HttpError(404, 'Booking not found.');
  if (appt.slot.startsAt < new Date()) throw new HttpError(400, 'This session has already started.');
  await prisma.appointment.delete({ where: { id: appt.id } });
  await sendMail({
    to: appt.slot.counsellor.email,
    subject: `Booking cancelled: ${when(appt.slot.startsAt)}`,
    text: `${req.user.name} cancelled the session on ${when(appt.slot.startsAt)}. The time is free again.`,
  });
  await notify([appt.slot.counsellorId], { kind: 'booking', title: `Booking cancelled: ${req.user.name}, ${when(appt.slot.startsAt)}`, link: '/counsellor' });
  res.json({ message: 'Your booking is cancelled.' });
}));

/* --------------------------------- Chat --------------------------------- */

export const messageOut = (m) => ({
  id: m.id, from_student: m.fromStudent, body: decryptText(m.body), sender: m.sender?.name || null,
  created_at: m.createdAt, read_at: m.readAt,
});

router.get('/chat', ah(async (req, res) => {
  const conv = await prisma.conversation.findUnique({ where: { studentId: req.user.id } });
  if (!conv) return res.json({ messages: [] });
  const messages = await prisma.message.findMany({
    where: { conversationId: conv.id }, orderBy: { createdAt: 'asc' }, take: 300,
    include: { sender: { select: { name: true } } },
  });
  await prisma.message.updateMany({ where: { conversationId: conv.id, fromStudent: false, readAt: null }, data: { readAt: new Date() } });
  res.json({ messages: messages.map(messageOut) });
}));

router.post('/chat', chatLimiter, validate(messageSchema), ah(async (req, res) => {
  const conv = await prisma.conversation.upsert({
    where: { studentId: req.user.id },
    create: { studentId: req.user.id },
    update: { lastMessageAt: new Date() },
  });
  const msg = await prisma.message.create({
    data: { conversationId: conv.id, senderId: req.user.id, fromStudent: true, body: encryptText(req.body.body) },
    include: { sender: { select: { name: true } } },
  });
  // Counsellors may not read the chat for hours: crisis messages also raise an alert
  // and show the helplines to the student right away. The student wrote to the
  // counsellors directly, so the alert carries their name.
  const safety = await callAiOr('/ai/safety/check', { text: req.body.body }, { is_crisis: false });
  if (safety.is_crisis) await recordCrisis({ ...req.user, consentCounsellorShare: true }, { source: 'chat', band: 'Red' });
  // One unread note per conversation (not one per message).
  await notify(await counsellorIds(), { kind: 'chat', title: `New message from ${req.user.name}`, link: '/counsellor', skipIfUnread: true });
  res.status(201).json({ message: messageOut(msg), safety: safety.is_crisis ? safety : null });
}));

export default router;
