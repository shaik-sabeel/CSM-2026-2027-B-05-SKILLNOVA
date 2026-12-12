// In-app notifications (+ optional email), and the reminder job.
import { prisma } from '../db.js';
import { config } from '../config.js';
import { sendMail } from './mail.js';
import { log } from '../lib/monitoring.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const TZ = process.env.APP_TIMEZONE || 'Asia/Kolkata';
const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
const when = (d) => new Date(d).toLocaleString('en-IN', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * Notify one or more users. With dedupeKey, the same notification is never
 * created twice for a user. With email: true, users who allow reminder emails
 * also get an email (only the title and a link: never private details).
 * Returns how many new notifications were created.
 */
export async function notify(userIds, { kind, title, body = null, link = null, dedupeKey = null, email = false, skipIfUnread = false }) {
  let created = 0;
  for (const userId of [...new Set(userIds)].filter(Boolean)) {
    // e.g. chat: one unread "New message from Asha" is enough, not one per message.
    if (skipIfUnread && await prisma.notification.findFirst({ where: { userId, kind, title, readAt: null } })) continue;
    try {
      await prisma.notification.create({ data: { userId, kind, title, body, link, dedupeKey } });
      created++;
    } catch (err) {
      if (err.code === 'P2002') continue; // already sent
      throw err;
    }
    if (email) {
      const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true, emailReminders: true } });
      if (u?.emailReminders) {
        await sendMail({
          to: u.email,
          subject: title,
          text: `Hi ${u.name},\n\n${body || title}\n\nOpen Skill Nova: ${config.appUrl}${link || ''}\n\nYou can turn reminder emails off in Settings & Privacy.`,
        });
      }
    }
  }
  return created;
}

export const counsellorIds = async () =>
  (await prisma.user.findMany({ where: { role: 'COUNSELLOR' }, select: { id: true } })).map(u => u.id);

/** One pass of all reminders. Safe to run often: dedupe keys stop repeats. */
export async function runReminders(now = new Date()) {
  const t = now.getTime();
  let sent = 0;

  // 1. Counselling sessions: 24 hours and 1 hour before.
  const soon = await prisma.appointment.findMany({
    where: { status: 'BOOKED', slot: { startsAt: { gt: now, lte: new Date(t + DAY) } } },
    include: { slot: { include: { counsellor: { select: { id: true, name: true } } } }, student: { select: { id: true, name: true } } },
  });
  for (const a of soon) {
    const left = a.slot.startsAt.getTime() - t;
    const which = left <= HOUR ? '1h' : '24h';
    const label = which === '1h' ? 'in about 1 hour' : 'tomorrow';
    sent += await notify([a.studentId], {
      kind: 'reminder', title: `Your counselling session is ${label} (${when(a.slot.startsAt)})`,
      body: `With ${a.slot.counsellor.name}${a.slot.location ? ` · ${a.slot.location}` : ''}.`, link: '/wellbeing', dedupeKey: `appt:${a.id}:${which}`, email: true,
    });
    sent += await notify([a.slot.counsellor.id], {
      kind: 'reminder', title: `Session with ${a.student.name} ${label} (${when(a.slot.startsAt)})`,
      link: '/counsellor', dedupeKey: `appt:${a.id}:${which}`, email: true,
    });
  }

  // 2. Application deadlines in the next 2 days (still to apply).
  const deadlines = await prisma.jobApplication.findMany({
    where: { status: { in: ['WISHLIST', 'APPLIED'] }, deadline: { gte: new Date(t - DAY / 2), lte: new Date(t + 2 * DAY) } },
  });
  for (const d of deadlines) {
    sent += await notify([d.userId], {
      kind: 'deadline', title: `Deadline soon: ${d.company} – ${d.role}`, body: `Apply by ${dayKey(d.deadline)}.`,
      link: '/applications', dedupeKey: `deadline:${d.id}:${dayKey(d.deadline)}`, email: true,
    });
  }

  // 3. Quiz topics due for revision (one note per student per day).
  const due = await prisma.topicReview.findMany({ where: { dueAt: { lte: now } }, select: { userId: true, topic: true } });
  const byUser = due.reduce((m, r) => m.set(r.userId, [...(m.get(r.userId) || []), r.topic]), new Map());
  for (const [userId, topics] of byUser) {
    sent += await notify([userId], {
      kind: 'revision', title: `Time to revise: ${topics.slice(0, 3).join(', ')}${topics.length > 3 ? ` and ${topics.length - 3} more` : ''}`,
      link: '/quizzes', dedupeKey: `revision:${dayKey(now)}`,
    });
  }

  // 4. Optional check-in nudge: nothing for 3 days (students who turned it on).
  const nudge = await prisma.user.findMany({
    where: { role: 'STUDENT', checkinReminders: true, checkIns: { none: { createdAt: { gte: new Date(t - 3 * DAY) } } } },
    select: { id: true },
  });
  for (const u of nudge) {
    sent += await notify([u.id], {
      kind: 'checkin', title: 'How are you doing? A 1-minute check-in helps you see patterns.', link: '/wellbeing', dedupeKey: `checkin:${dayKey(now)}`,
    });
  }

  // 5. Crisis alerts still New after 24 hours -> every counsellor (once per alert).
  const overdue = await prisma.alert.findMany({ where: { status: 'NEW', lastSignalAt: { lte: new Date(t - DAY) } }, select: { id: true } });
  if (overdue.length) {
    const ids = await counsellorIds();
    for (const a of overdue) {
      sent += await notify(ids, { kind: 'alert', title: 'A crisis alert is overdue (no one has responded for 24 hours)', link: '/counsellor', dedupeKey: `overdue:${a.id}`, email: true });
    }
  }
  return sent;
}

/** For the health check: when did the reminder job last finish? */
export const reminderStatus = { started: false, lastRun: null, lastError: null };

/** Run the reminders every 15 minutes. A Postgres advisory lock makes sure only one API instance does it. */
export function startReminderJob() {
  const LOCK = 727001;
  const tick = async () => {
    try {
      const [{ locked }] = await prisma.$queryRaw`SELECT pg_try_advisory_lock(${LOCK}) AS locked`;
      if (!locked) return;
      try {
        const n = await runReminders();
        reminderStatus.lastRun = Date.now(); reminderStatus.lastError = null;
        if (n) log('info', 'reminders sent', { count: n });
      } finally {
        await prisma.$queryRaw`SELECT pg_advisory_unlock(${LOCK})`;
      }
    } catch (err) {
      reminderStatus.lastError = err.message;
      log('error', 'reminder job failed', { error: err.message });
    }
  };
  reminderStatus.started = true;
  setTimeout(tick, 30_000);
  return setInterval(tick, 15 * 60_000);
}
