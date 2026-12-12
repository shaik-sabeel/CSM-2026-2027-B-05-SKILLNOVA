import { decryptText } from './crypto.js';
import { config } from '../config.js';

// Turn database rows into the JSON shapes the web app already uses,
// so the screens did not need to change when storage moved to PostgreSQL.

export function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role.toLowerCase(), // the web app compares with 'student' / 'counsellor'
    targetRole: u.targetRole,
    level: u.level,
    weeklyHours: u.weeklyHours,
    streak: u.streak,
    freezeCredits: u.freezeCredits,
    restDayActive: u.restDayActive,
    emailVerified: !!u.emailVerifiedAt,
    notifications: { emailReminders: u.emailReminders, checkinReminders: u.checkinReminders },
    createdAt: u.createdAt,
    consent: {
      wellbeing: u.consentWellbeing,
      behaviour: u.consentBehaviour,
      counsellorShare: u.consentCounsellorShare,
      guruAi: u.consentGuruAi,
      updatedAt: u.consentUpdatedAt,
    },
    pilot: { active: config.pilot.active, consent: u.pilotConsent ?? null, consentAt: u.pilotConsentAt ?? null },
  };
}

export function presentRoadmap(r) {
  return { ...r.data, id: r.id, userId: r.userId, createdAt: r.createdAt };
}

export function presentCheckIn(c, userName) {
  return {
    id: c.id,
    userId: c.userId,
    userName,
    date: c.createdAt,
    mood_rating: c.moodRating,
    sleep_hours: c.sleepHours,
    journal_text: decryptText(c.journalText),
    wellbeing_analysis: c.analysis,
    safety_eval: c.safetyEval ?? { is_crisis: c.isCrisis },
  };
}
