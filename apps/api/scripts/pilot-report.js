// Pilot study report (for the project team). Totals only: no names, emails or wellbeing answers,
// and only students who agreed to take part in the pilot.
// Usage: npm run pilot:report -- [--since 2026-12-01] [--feedback]
//   --feedback  also prints the feedback messages (and the email of people who allowed contact)
import { prisma } from '../src/db.js';
import { decryptText } from '../src/lib/crypto.js';

const arg = (name) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : undefined; };
const since = arg('--since') ? new Date(arg('--since')) : new Date(Date.now() - 28 * 864e5);
const showFeedback = process.argv.includes('--feedback');
if (Number.isNaN(since.getTime())) { console.error('Bad --since date (use YYYY-MM-DD)'); process.exit(1); }

const weekOf = (d) => { const x = new Date(d); x.setUTCHours(0, 0, 0, 0); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };

const students = await prisma.user.findMany({ where: { role: 'STUDENT' }, select: { id: true, pilotConsent: true, createdAt: true } });
const ids = students.filter(s => s.pilotConsent === true).map(s => s.id);
const inWindow = { userId: { in: ids }, createdAt: { gte: since } };

const features = {
  'Roadmaps made': await prisma.roadmap.findMany({ where: inWindow, select: { userId: true, createdAt: true } }),
  'Wellbeing check-ins': await prisma.checkIn.findMany({ where: inWindow, select: { userId: true, createdAt: true } }),
  'Mock interview answers': await prisma.interviewResult.findMany({ where: inWindow, select: { userId: true, createdAt: true } }),
  'Resume analyses': await prisma.resumeAnalysis.findMany({ where: inWindow, select: { userId: true, createdAt: true } }),
  'Quiz attempts': await prisma.quizAttempt.findMany({ where: inWindow, select: { userId: true, createdAt: true } }),
  'Coding submissions': await prisma.codingSubmission.findMany({ where: inWindow, select: { userId: true, createdAt: true } }),
  'Job applications tracked': await prisma.jobApplication.findMany({ where: inWindow, select: { userId: true, createdAt: true } }),
  'Counselling sessions booked': (await prisma.appointment.findMany({ where: { studentId: { in: ids }, createdAt: { gte: since } }, select: { studentId: true, createdAt: true } }))
    .map(a => ({ userId: a.studentId, createdAt: a.createdAt })),
};

const out = [];
out.push(`# Skill Nova pilot report`, ``, `Period: ${since.toISOString().slice(0, 10)} to ${new Date().toISOString().slice(0, 10)}`, ``);
out.push(`## Participants`, ``,
  `| | Students |`, `|---|---|`,
  `| Accounts | ${students.length} |`,
  `| Agreed to the pilot | ${ids.length} |`,
  `| Said no | ${students.filter(s => s.pilotConsent === false).length} |`,
  `| Not asked yet | ${students.filter(s => s.pilotConsent == null).length} |`, ``);

out.push(`## Feature use (pilot participants)`, ``, `| Feature | Times used | Students who used it |`, `|---|---|---|`);
for (const [name, rows] of Object.entries(features)) out.push(`| ${name} | ${rows.length} | ${new Set(rows.map(r => r.userId)).size} |`);

const weekly = new Map();
for (const rows of Object.values(features)) for (const r of rows) {
  const w = weekOf(r.createdAt); if (!weekly.has(w)) weekly.set(w, new Set()); weekly.get(w).add(r.userId);
}
out.push(``, `## Active participants per week`, ``, `| Week starting | Active students |`, `|---|---|`);
for (const [w, set] of [...weekly].sort()) out.push(`| ${w} | ${set.size} |`);
if (!weekly.size) out.push(`| – | 0 |`);

const fb = await prisma.feedback.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: 'asc' }, include: { user: { select: { email: true } } } });
const rated = fb.filter(f => f.rating);
out.push(``, `## Feedback`, ``, `${fb.length} messages` + (rated.length ? `, average rating ${(rated.reduce((a, f) => a + f.rating, 0) / rated.length).toFixed(1)} / 5 (${rated.length} rated)` : ''), ``,
  `| Kind | Count |`, `|---|---|`);
for (const k of ['bug', 'idea', 'praise', 'other']) out.push(`| ${k} | ${fb.filter(f => f.kind === k).length} |`);
if (showFeedback && fb.length) {
  out.push(``, `### Messages`, ``);
  for (const f of fb) {
    out.push(`- **${f.kind}**${f.rating ? ` (${f.rating}/5)` : ''} · ${f.role.toLowerCase()} · ${f.page || '-'} · ${f.createdAt.toISOString().slice(0, 10)}${f.user ? ` · contact: ${f.user.email}` : ''}`);
    out.push(`  > ${decryptText(f.message).replace(/\n+/g, ' ')}`);
  }
}
console.log(out.join('\n'));
await prisma.$disconnect();
