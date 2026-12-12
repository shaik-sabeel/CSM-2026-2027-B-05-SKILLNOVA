import bcrypt from 'bcryptjs';
import request from 'supertest';
import { prisma } from '../src/db.js';
import { createApp } from '../src/app.js';
import { signToken } from '../src/middleware/auth.js';

export const app = createApp();
export const api = () => request(app);

export async function resetDb() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "AuthToken","Feedback","Notification","Message","Conversation","Appointment","CounsellorSlot","AnonymousSignal","AlertNote","Alert","JobApplication","ResumeProfile","CodingSubmission","TopicReview","QuizQuestion","QuizAttempt","ResumeAnalysis","InterviewResult","CheckIn","Roadmap","User" CASCADE',
  );
}

export async function makeUser({ role = 'STUDENT', email, name = 'Test User', consentCounsellorShare = false } = {}) {
  const user = await prisma.user.create({
    data: {
      email: email || `${role.toLowerCase()}-${Math.random().toString(36).slice(2)}@test.edu`,
      name,
      role,
      consentCounsellorShare,
      passwordHash: await bcrypt.hash('password123', 4),
    },
  });
  return { user, auth: { Authorization: `Bearer ${signToken(user)}` } };
}

/** A small fake roadmap like the AI service returns. */
export const fakeRoadmap = (skill = 'Python') => ({
  skill,
  level: 'beginner',
  phases: [
    {
      phase_num: 1,
      topics: [{ id: 't1', name: 'Intro', est_hours: 4, status: 'pending' }, { id: 't2', name: 'Syntax', est_hours: 6, status: 'pending' }],
      project_options: [{ id: 'p1-a', title: 'CLI app' }],
      project_selected: null,
    },
  ],
});

/** A fake wellbeing analysis like the AI service returns. */
export const fakeAnalysis = ({ band = 'Green', crisis = false, wbi = 20 } = {}) => ({
  wbi_score: wbi,
  band,
  is_crisis: crisis,
  safety_eval: { is_crisis: crisis },
  breakdown: { journal_nlp: { stress_probability: 0.2 } },
});
