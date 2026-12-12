// The bell: list and mark notifications as read.
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah } from '../lib/http.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const readSchema = z.object({ ids: z.array(z.string().uuid()).max(100).optional(), all: z.boolean().optional() })
  .refine(v => v.all || v.ids?.length, 'say which notifications to mark');

router.get('/', ah(async (req, res) => {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.notification.count({ where: { userId: req.user.id, readAt: null } }),
  ]);
  res.json({ unread, items: items.map(n => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, link: n.link, read: !!n.readAt, created_at: n.createdAt })) });
}));

router.post('/read', validate(readSchema), ah(async (req, res) => {
  const where = { userId: req.user.id, readAt: null, ...(req.body.all ? {} : { id: { in: req.body.ids } }) };
  const { count } = await prisma.notification.updateMany({ where, data: { readAt: new Date() } });
  res.json({ marked: count });
}));

export default router;
