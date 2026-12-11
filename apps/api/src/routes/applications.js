// Job / internship tracker: Wishlist -> Applied -> Test -> Interview -> Offer (or Rejected).
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';

const router = Router();
export const STATUSES = ['WISHLIST', 'APPLIED', 'TEST', 'INTERVIEW', 'OFFER', 'REJECTED'];

const opt = (max) => z.string().trim().max(max).optional().nullable().transform(v => (v ? v : null));
const date = z.union([z.string().date(), z.string().datetime()]).optional().nullable()
  .transform(v => (v ? new Date(v) : null));
const url = z.string().trim().max(500).optional().nullable()
  .refine(v => !v || /^https?:\/\//i.test(v), 'link must start with http:// or https://')
  .transform(v => (v ? v : null));

const base = {
  company: z.string().trim().min(1, 'enter the company').max(120),
  role: z.string().trim().min(1, 'enter the role').max(120),
  kind: z.enum(['job', 'internship']).default('job'),
  status: z.enum(STATUSES).default('WISHLIST'),
  link: url, location: opt(120), stipend: opt(80), deadline: date, notes: opt(2000),
};
const createSchema = z.object(base);
const updateSchema = z.object(Object.fromEntries(Object.entries(base).map(([k, v]) => [k, v.optional()])))
  .refine(v => Object.keys(v).length > 0, 'nothing to change');

async function own(userId, id) {
  const row = await prisma.jobApplication.findFirst({ where: { id, userId } });
  if (!row) throw new HttpError(404, 'Application not found.');
  return row;
}

router.get('/', ah(async (req, res) => {
  res.json(await prisma.jobApplication.findMany({ where: { userId: req.user.id }, orderBy: [{ deadline: 'asc' }, { updatedAt: 'desc' }] }));
}));

router.post('/', validate(createSchema), ah(async (req, res) => {
  const count = await prisma.jobApplication.count({ where: { userId: req.user.id } });
  if (count >= 300) throw new HttpError(400, 'You can track up to 300 applications.');
  const data = { ...req.body, userId: req.user.id };
  if (data.status !== 'WISHLIST') data.appliedAt = new Date();
  res.status(201).json(await prisma.jobApplication.create({ data }));
}));

router.patch('/:id', validate(updateSchema), ah(async (req, res) => {
  const row = await own(req.user.id, req.params.id);
  const data = { ...req.body };
  // First time it leaves the wishlist, remember when they applied.
  if (data.status && data.status !== 'WISHLIST' && !row.appliedAt) data.appliedAt = new Date();
  res.json(await prisma.jobApplication.update({ where: { id: row.id }, data }));
}));

router.delete('/:id', ah(async (req, res) => {
  const row = await own(req.user.id, req.params.id);
  await prisma.jobApplication.delete({ where: { id: row.id } });
  res.json({ message: 'Deleted.' });
}));

// Counts per stage + deadlines in the next 7 days (for the dashboard).
router.get('/summary', ah(async (req, res) => {
  const rows = await prisma.jobApplication.findMany({ where: { userId: req.user.id }, select: { status: true, deadline: true, company: true, role: true, id: true } });
  const now = Date.now();
  const week = now + 7 * 86400000;
  res.json({
    total: rows.length,
    by_status: Object.fromEntries(STATUSES.map(s => [s, rows.filter(r => r.status === s).length])),
    upcoming_deadlines: rows
      .filter(r => r.deadline && r.deadline.getTime() >= now - 86400000 && r.deadline.getTime() <= week && ['WISHLIST', 'APPLIED'].includes(r.status))
      .sort((a, b) => a.deadline - b.deadline)
      .map(r => ({ id: r.id, company: r.company, role: r.role, deadline: r.deadline })),
  });
}));

export default router;
