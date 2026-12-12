import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { setSessionCookie, clearSessionCookie } from '../middleware/auth.js';
import { publicUser, presentCheckIn, presentRoadmap } from '../lib/present.js';
import { passwordRule } from './auth.js';
import { decryptText } from '../lib/crypto.js';

const router = Router();

const profileSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  targetRole: z.string().trim().min(1).max(80).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  weeklyHours: z.number().int().min(1).max(80).optional(),
  notifications: z.object({ emailReminders: z.boolean().optional(), checkinReminders: z.boolean().optional() }).optional(),
  consent: z.object({
    wellbeing: z.boolean().optional(),
    behaviour: z.boolean().optional(),
    counsellorShare: z.boolean().optional(),
    guruAi: z.boolean().optional(),
  }).optional(),
  pilotConsent: z.boolean().optional(),
});
const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'enter your current password').max(200),
  newPassword: passwordRule,
});
const deleteSchema = z.object({
  password: z.string().min(1, 'enter your password').max(200),
  confirm: z.literal('DELETE', { errorMap: () => ({ message: 'type DELETE to confirm' }) }),
});

async function checkPassword(user, password) {
  if (!(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(400, 'Your password is not correct.');
}

router.patch('/profile', validate(profileSchema), ah(async (req, res) => {
  const { name, targetRole, level, weeklyHours, consent, notifications, pilotConsent } = req.body;
  const data = {};
  if (name !== undefined) data.name = name;
  if (targetRole !== undefined) data.targetRole = targetRole;
  if (level !== undefined) data.level = level;
  if (weeklyHours !== undefined) data.weeklyHours = weeklyHours;
  if (notifications?.emailReminders !== undefined) data.emailReminders = notifications.emailReminders;
  if (notifications?.checkinReminders !== undefined) data.checkinReminders = notifications.checkinReminders;
  if (consent) {
    if (consent.wellbeing !== undefined) data.consentWellbeing = consent.wellbeing;
    if (consent.behaviour !== undefined) data.consentBehaviour = consent.behaviour;
    if (consent.counsellorShare !== undefined) data.consentCounsellorShare = consent.counsellorShare;
    if (consent.guruAi !== undefined) data.consentGuruAi = consent.guruAi;
    data.consentUpdatedAt = new Date();
  }
  if (pilotConsent !== undefined) { data.pilotConsent = pilotConsent; data.pilotConsentAt = new Date(); }
  const user = await prisma.user.update({ where: { id: req.user.id }, data });
  res.json({ message: 'Saved.', user: publicUser(user) });
}));

// Change password: other devices are logged out, this one stays logged in.
router.post('/password', validate(passwordSchema), ah(async (req, res) => {
  await checkPassword(req.user, req.body.currentPassword);
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: await bcrypt.hash(req.body.newPassword, 10), tokenVersion: { increment: 1 } },
  });
  setSessionCookie(res, user);
  res.json({ message: 'Password changed. You were logged out on your other devices.' });
}));

// "Download my data" (India DPDP Act 2023: right to access).
router.get('/me/export', ah(async (req, res) => {
  const id = req.user.id;
  const [roadmaps, checkIns, interviews, resumes, quizzes, resumeProfile, coding, applications, feedback] = await Promise.all([
    prisma.roadmap.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
    prisma.checkIn.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
    prisma.interviewResult.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
    prisma.resumeAnalysis.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
    prisma.quizAttempt.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
    prisma.resumeProfile.findUnique({ where: { userId: id } }),
    prisma.codingSubmission.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
    prisma.jobApplication.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
    prisma.feedback.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
  ]);
  const strip = ({ userId, ...rest }) => rest;
  const file = {
    exportedAt: new Date().toISOString(),
    note: 'All personal data Skill Nova holds about you. Your password is not included.',
    profile: publicUser(req.user),
    roadmaps: roadmaps.map(presentRoadmap).map(strip),
    wellbeingCheckIns: checkIns.map(c => strip(presentCheckIn(c, req.user.name))),
    interviewResults: interviews.map(strip),
    resumeAnalyses: resumes.map(strip),
    quizAttempts: quizzes.map(strip),
    resumeBuilder: resumeProfile?.data ?? null,
    codingSubmissions: coding.map(strip),
    jobApplications: applications.map(strip),
    feedback: feedback.map(f => strip({ ...f, message: decryptText(f.message) })),
  };
  const day = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Disposition', `attachment; filename="skillnova-my-data-${day}.json"`);
  res.json(file);
}));

// Delete my account and everything linked to it (right to erasure). Cannot be undone.
router.delete('/me', validate(deleteSchema), ah(async (req, res) => {
  await checkPassword(req.user, req.body.password);
  if (req.user.role === 'COUNSELLOR') {
    const others = await prisma.user.count({ where: { role: 'COUNSELLOR', id: { not: req.user.id } } });
    if (others === 0) throw new HttpError(400, 'You are the only counsellor. Create another counsellor account before deleting this one.');
  }
  await prisma.user.delete({ where: { id: req.user.id } }); // roadmaps, check-ins, etc. are deleted with it
  clearSessionCookie(res);
  res.json({ message: 'Your account and all your data have been deleted.' });
}));

export default router;
