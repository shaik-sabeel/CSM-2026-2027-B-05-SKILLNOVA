import { Router } from 'express';
import { prisma } from '../db.js';
import { ah } from '../lib/http.js';
import { config } from '../config.js';

const router = Router();

// Mounted behind requireAuth + requireRole('COUNSELLOR').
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

  // Crisis alerts name a student only if that student agreed to counsellor sharing.
  const alerts = await prisma.checkIn.findMany({
    where: { isCrisis: true, user: { role: 'STUDENT', consentCounsellorShare: true } },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: { id: true, createdAt: true, band: true, user: { select: { name: true } } },
  });

  res.json({
    cohort_total: studentCount,
    assessed_students: latest.length,
    k_anonymity_threshold: config.kAnonymity,
    k_anonymity_met: meetsK,
    // Below the threshold the breakdown could identify people, so it is withheld.
    wellbeing_bands: meetsK ? bands : null,
    consented_alerts: alerts.map(a => ({
      id: a.id, userName: a.user.name, date: a.createdAt, band: a.band, support_triggered: true,
    })),
  });
}));

export default router;
