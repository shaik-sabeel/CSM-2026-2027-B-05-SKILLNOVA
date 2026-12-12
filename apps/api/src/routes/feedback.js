// In-app feedback about Skill Nova (pilot). Anonymous unless the person allows contact.
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { feedbackLimiter } from '../middleware/rateLimit.js';
import { encryptText } from '../lib/crypto.js';

const router = Router();

const schema = z.object({
  kind: z.enum(['bug', 'idea', 'praise', 'other']),
  rating: z.number().int().min(1).max(5).optional(),
  message: z.string().trim().min(3, 'write a few words').max(2000),
  // Page path only, e.g. /roadmaps (no query string)
  page: z.string().max(100).regex(/^\/[a-z0-9/_-]*$/i).optional(),
  contactOk: z.boolean().default(false),
});

router.post('/', feedbackLimiter, validate(schema), ah(async (req, res) => {
  const { kind, rating, message, page, contactOk } = req.body;
  await prisma.feedback.create({
    data: {
      userId: contactOk ? req.user.id : null,
      role: req.user.role,
      kind,
      rating: rating ?? null,
      message: encryptText(message),
      page: page ?? null,
    },
  });
  res.status(201).json({ message: 'Thank you! Your feedback was sent to the Skill Nova team.' });
}));

export default router;
