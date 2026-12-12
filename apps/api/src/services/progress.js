// A student's real progress across all features: activity days, streak, mastery
// and "what to do next". Used by the dashboard.
import { prisma } from '../db.js';
import { PROBLEM_COUNT } from '../routes/coding.js';

const TZ = process.env.APP_TIMEZONE || 'Asia/Kolkata';
const DAY = 86400000;

/** "2026-12-11" for a date, in the college's time zone (so a 11:30 pm session counts for that day). */
export const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });

/** Consecutive active days ending today (or yesterday, so the streak is not lost before you study today). */
export function streakFrom(days, now = new Date()) {
  const set = new Set(days);
  let cursor = new Date(now);
  if (!set.has(dayKey(cursor))) cursor = new Date(cursor.getTime() - DAY);
  let streak = 0;
  while (set.has(dayKey(cursor))) {
    streak++;
    cursor = new Date(cursor.getTime() - DAY);
  }
  return streak;
}

function roadmapStats(data) {
  let total = 0, done = 0;
  const doneNames = [];
  let next = null;
  for (const p of data?.phases || []) {
    for (const t of p.topics || []) {
      total++;
      if (t.status === 'completed') { done++; doneNames.push(String(t.name).toLowerCase()); } else if (!next) next = t.name;
    }
  }
  return { total, done, doneNames, next, hasProject: (data?.phases || []).some(p => p.project_selected) };
}

export async function studentProgress(user, now = new Date()) {
  const since = new Date(now.getTime() - 60 * DAY);
  const id = user.id;
  const [roadmap, checkIns, interviews, quizzes, reviews, solvedRows, codingRuns, apps, resume, problemsTotal] = await Promise.all([
    prisma.roadmap.findFirst({ where: { userId: id }, orderBy: { createdAt: 'desc' } }),
    prisma.checkIn.findMany({ where: { userId: id }, orderBy: { createdAt: 'asc' } }),
    prisma.interviewResult.findMany({ where: { userId: id }, orderBy: { createdAt: 'desc' }, take: 50, select: { score: true, createdAt: true, result: true } }),
    prisma.quizAttempt.findMany({ where: { userId: id, completedAt: { not: null } }, orderBy: { completedAt: 'desc' }, take: 100, select: { topic: true, topicKey: true, score: true, total: true, completedAt: true } }),
    prisma.topicReview.findMany({ where: { userId: id } }),
    prisma.codingSubmission.findMany({ where: { userId: id, solved: true }, distinct: ['problemId'], select: { problemId: true } }),
    prisma.codingSubmission.findMany({ where: { userId: id, createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.jobApplication.findMany({ where: { userId: id }, select: { status: true, deadline: true, company: true, role: true } }),
    prisma.resumeAnalysis.findFirst({ where: { userId: id }, orderBy: { createdAt: 'desc' }, select: { atsScore: true, createdAt: true } }),
    Promise.resolve(PROBLEM_COUNT),
  ]);

  // Activity days (anything the student actively did).
  const days = [
    ...checkIns.map(c => c.createdAt), ...interviews.map(i => i.createdAt), ...quizzes.map(q => q.completedAt),
    ...codingRuns.map(c => c.createdAt), ...(roadmap ? [roadmap.updatedAt] : []),
  ].filter(d => d >= since).map(dayKey);
  const uniqueDays = [...new Set(days)];
  const last14 = new Set(Array.from({ length: 14 }, (_, i) => dayKey(new Date(now.getTime() - i * DAY))));
  const activeDays14 = uniqueDays.filter(d => last14.has(d)).length;

  // Mastery parts (0-100 each).
  const rs = roadmapStats(roadmap?.data);
  const roadmapPct = rs.total ? Math.round((rs.done / rs.total) * 100) : 0;
  const latestByTopic = new Map();
  for (const q of quizzes) if (!latestByTopic.has(q.topicKey)) latestByTopic.set(q.topicKey, q);
  const quizPct = latestByTopic.size
    ? Math.round([...latestByTopic.values()].reduce((a, q) => a + q.score / q.total, 0) / latestByTopic.size * 100) : 0;
  const codingPct = Math.round((solvedRows.length / problemsTotal) * 100);
  // Weighted only over the parts the student has started, so a new feature does not pull the score down to zero.
  const parts = [[roadmapPct, 0.5, rs.total > 0], [quizPct, 0.3, latestByTopic.size > 0], [codingPct, 0.2, solvedRows.length > 0]].filter(p => p[2]);
  const weight = parts.reduce((a, p) => a + p[1], 0);
  const skillMastery = weight ? Math.round(parts.reduce((a, p) => a + p[0] * p[1], 0) / weight) : 0;

  const interviewAvg = interviews.length ? Math.round(interviews.slice(0, 10).reduce((a, i) => a + i.score, 0) / Math.min(10, interviews.length)) : 0;
  const weakest = (() => {
    const dims = { technical_accuracy: [], depth: [], structure: [], communication: [] };
    for (const i of interviews.slice(0, 10)) {
      const s = i.result?.scores;
      if (i.result?.graded_by === 'ai' && s) for (const k of Object.keys(dims)) if (typeof s[k] === 'number') dims[k].push(s[k]);
    }
    const avg = Object.entries(dims).filter(([, v]) => v.length).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]);
    return avg.length ? avg.sort((a, b) => a[1] - b[1])[0] : null;
  })();

  const dueReviews = reviews.filter(r => r.dueAt <= now).map(r => r.topic);
  const soon = apps.filter(a => a.deadline && ['WISHLIST', 'APPLIED'].includes(a.status)
    && a.deadline.getTime() >= now.getTime() - DAY && a.deadline.getTime() <= now.getTime() + 3 * DAY);

  // What to do next (most useful first, at most 5).
  const next = [];
  for (const a of soon) next.push({ kind: 'deadline', text: `Apply to ${a.company} (${a.role}) before ${dayKey(a.deadline)}`, tab: 'applications' });
  if (dueReviews.length) next.push({ kind: 'revision', text: `Revise ${dueReviews.slice(0, 3).join(', ')} (quiz due today)`, tab: 'quizzes' });
  // The core idea: stress in the last week -> offer a lighter plan.
  const lastCheck = checkIns[checkIns.length - 1];
  if (roadmap && lastCheck && lastCheck.band !== 'Green' && now - lastCheck.createdAt < 7 * DAY && (roadmap.data?.load_mode || 'normal') === 'normal') {
    next.push({ kind: 'wellbeing', text: `Your last check-in was ${lastCheck.band}: make your study plan lighter this week`, tab: 'roadmap' });
  }
  if (rs.next) next.push({ kind: 'roadmap', text: `Next roadmap topic: ${rs.next}`, tab: 'roadmap' });
  else if (!roadmap) next.push({ kind: 'roadmap', text: 'Create a roadmap for the skill you want to learn', tab: 'roadmap' });
  if (!resume) next.push({ kind: 'resume', text: 'Check your resume against a job description', tab: 'resume' });
  if (!interviews.length) next.push({ kind: 'interview', text: 'Try your first mock interview', tab: 'interview' });
  else if (weakest && weakest[1] < 3) {
    const label = { technical_accuracy: 'correctness', depth: 'depth', structure: 'answer structure (STAR)', communication: 'communication' }[weakest[0]];
    next.push({ kind: 'interview', text: `Practise interview ${label}: your weakest area (${weakest[1].toFixed(1)}/5)`, tab: 'interview' });
  }
  if (solvedRows.length < problemsTotal) next.push({ kind: 'coding', text: `Solve a coding problem (${solvedRows.length}/${problemsTotal} done)`, tab: 'practice' });

  return {
    roadmap, rs, checkIns,
    readinessInputs: {
      skill_mastery: skillMastery,
      interview_score: interviewAvg,
      resume_score: resume?.atsScore ?? 0,
      project_score: rs.hasProject ? 60 : 0,
      study_consistency: Math.round((activeDays14 / 14) * 100),
    },
    progress: {
      streak: streakFrom(uniqueDays, now),
      active_days_last_14: activeDays14,
      roadmap_pct: roadmapPct,
      quizzes: { topics: latestByTopic.size, avg_pct: quizPct, due_revisions: dueReviews },
      coding: { solved: solvedRows.length, total: problemsTotal },
      interviews: { count: interviews.length, avg_score: interviewAvg },
      resume: resume ? { ats_score: resume.atsScore, checked_at: resume.createdAt } : null,
      applications: {
        total: apps.length,
        in_progress: apps.filter(a => ['APPLIED', 'TEST', 'INTERVIEW'].includes(a.status)).length,
        offers: apps.filter(a => a.status === 'OFFER').length,
      },
    },
    next_steps: next.slice(0, 5),
  };
}
