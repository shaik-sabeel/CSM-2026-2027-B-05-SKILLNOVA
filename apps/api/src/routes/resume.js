// Resume: PDF upload -> text, and the resume builder's saved data.
import express, { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { forwardRaw } from '../services/ai.js';

const router = Router();
const line = (max = 200) => z.string().trim().max(max).default('');
const list = (item, max) => z.array(item).max(max).default([]);

export const profileSchema = z.object({
  name: line(80),
  headline: line(120),
  email: line(120),
  phone: line(40),
  location: line(80),
  links: list(z.string().trim().max(200), 4),
  summary: line(600),
  education: list(z.object({ school: line(120), degree: line(120), dates: line(40), score: line(40) }), 4),
  skills: list(z.object({ group: line(40), items: line(300) }), 6),
  projects: list(z.object({ name: line(100), tech: line(150), link: line(200), bullets: list(z.string().trim().max(300), 5) }), 5),
  experience: list(z.object({ role: line(100), org: line(100), dates: line(40), bullets: list(z.string().trim().max(300), 5) }), 5),
  achievements: list(z.string().trim().max(250), 6),
});

// Upload a PDF resume and get its text (max 5 MB).
router.post('/parse-pdf', express.raw({ type: ['application/pdf'], limit: '5mb' }), ah(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(400, 'Please upload a PDF file.');
  res.json(await forwardRaw('/ai/resume/parse-pdf', req.body, 'application/pdf', 'Could not read the PDF right now. You can paste the text instead.'));
}));

router.get('/profile', ah(async (req, res) => {
  const row = await prisma.resumeProfile.findUnique({ where: { userId: req.user.id } });
  res.json(row ? { ...row.data, updatedAt: row.updatedAt } : null);
}));

router.put('/profile', validate(profileSchema), ah(async (req, res) => {
  const row = await prisma.resumeProfile.upsert({
    where: { userId: req.user.id },
    create: { userId: req.user.id, data: req.body },
    update: { data: req.body },
  });
  res.json({ ...row.data, updatedAt: row.updatedAt });
}));

export default router;
