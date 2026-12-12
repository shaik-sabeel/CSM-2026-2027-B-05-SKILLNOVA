// Turning crisis signals into counsellor alerts.
import { prisma } from '../db.js';

const MERGE_WINDOW_MS = 24 * 60 * 60 * 1000;
export const OVERDUE_MS = 24 * 60 * 60 * 1000;

const SOURCE_LABEL = {
  journal: 'Journal entry',
  phq9: 'PHQ-9 question 9 (thoughts of self-harm)',
  guru: 'Mental Guru chat',
  chat: 'Message to the counsellors',
  assessment: 'Wellbeing check-in',
};
export const sourceLabel = (s) => SOURCE_LABEL[s] || s;

/** Which part of the check-in raised the crisis (for the counsellor; never the text itself). */
export function crisisSource(analysis, fallback = 'assessment') {
  const d = analysis?.safety_eval?.detectors_triggered || {};
  if (d.phq9_item9) return 'phq9';
  if (d.rule_engine || d.llm_safety_judge) return 'journal';
  return fallback;
}

/**
 * Record a crisis signal. Students who agreed to share their name get an alert
 * (or the open alert from the last 24 h gets one more signal). Others are only
 * counted anonymously.
 */
export async function recordCrisis(student, { source, band }) {
  if (student.role !== 'STUDENT') return null;
  if (!student.consentCounsellorShare) {
    await prisma.anonymousSignal.create({ data: { source } });
    return null;
  }
  const open = await prisma.alert.findFirst({
    where: { studentId: student.id, status: { not: 'RESOLVED' }, lastSignalAt: { gte: new Date(Date.now() - MERGE_WINDOW_MS) } },
    orderBy: { createdAt: 'desc' },
  });
  if (open) {
    const [alert] = await prisma.$transaction([
      prisma.alert.update({
        where: { id: open.id },
        // A new signal on an alert that was being handled puts it back at the top.
        data: { signals: { increment: 1 }, lastSignalAt: new Date(), band: band ?? open.band, ...(open.status === 'IN_PROGRESS' || open.status === 'CONTACTED' ? { status: 'NEW' } : {}) },
      }),
      prisma.alertNote.create({ data: { alertId: open.id, kind: 'signal', text: `New crisis signal: ${sourceLabel(source)}.` } }),
    ]);
    return alert;
  }
  const alert = await prisma.alert.create({
    data: { studentId: student.id, source, band, notes: { create: { kind: 'signal', text: `Crisis signal: ${sourceLabel(source)}.` } } },
  });
  // Tell every counsellor now (title only: no student details in the email).
  const { counsellorIds, notify } = await import('./notify.js');
  await notify(await counsellorIds(), { kind: 'alert', title: 'New crisis alert: please check Skill Nova', link: '/counsellor', dedupeKey: `alert:${alert.id}`, email: true });
  return alert;
}
