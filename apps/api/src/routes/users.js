import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { publicUser } from '../lib/present.js';

const router = Router();

const profileSchema = z.object({
  targetRole: z.string().trim().min(1).max(80).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  weeklyHours: z.number().int().min(1).max(80).optional(),
  consent: z.object({
    wellbeing: z.boolean().optional(),
    behaviour: z.boolean().optional(),
    counsellorShare: z.boolean().optional(),
  }).optional(),
});

router.patch('/profile', validate(profileSchema), ah(async (req, res) => {
  const { targetRole, level, weeklyHours, consent } = req.body;
  const data = {};
  if (targetRole !== undefined) data.targetRole = targetRole;
  if (level !== undefined) data.level = level;
  if (weeklyHours !== undefined) data.weeklyHours = weeklyHours;
  if (consent) {
    if (consent.wellbeing !== undefined) data.consentWellbeing = consent.wellbeing;
    if (consent.behaviour !== undefined) data.consentBehaviour = consent.behaviour;
    if (consent.counsellorShare !== undefined) data.consentCounsellorShare = consent.counsellorShare;
    data.consentUpdatedAt = new Date();
  }
  const user = await prisma.user.update({ where: { id: req.user.id }, data });
  res.json({ message: 'Profile updated successfully', user: publicUser(user) });
}));

export default router;
