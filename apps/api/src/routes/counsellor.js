// Counsellor area (mounted behind requireAuth + requireRole('COUNSELLOR')).
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { config } from '../config.js';
import { OVERDUE_MS, sourceLabel } from '../services/alerts.js';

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
  const shared = a.student.consentCounsellorShare;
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

export default router;
