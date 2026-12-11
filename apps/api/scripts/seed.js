// Demo data: one student and one counsellor (same logins as before).
// Safe to run many times. Usage: npm run seed
import bcrypt from 'bcryptjs';
import { prisma } from '../src/db.js';

const demo = [
  { email: 'student@college.edu', name: 'Alex Student', password: 'student123', role: 'STUDENT',
    level: 'intermediate', consentCounsellorShare: true },
  { email: 'counsellor@college.edu', name: 'Dr. Sarah Counsellor', password: 'counsellor123', role: 'COUNSELLOR' },
];

if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
  console.error('Refusing to create demo accounts in production (pass --force if you really mean it).');
  process.exit(1);
}

for (const { password, ...u } of demo) {
  await prisma.user.upsert({
    where: { email: u.email },
    update: {},
    create: { ...u, emailVerifiedAt: new Date(), passwordHash: await bcrypt.hash(password, 10) },
  });
  console.log(`ok  ${u.role.toLowerCase().padEnd(10)} ${u.email}`);
}
await prisma.$disconnect();
