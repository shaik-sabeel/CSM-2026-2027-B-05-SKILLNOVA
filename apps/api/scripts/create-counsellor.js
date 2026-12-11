// Create a counsellor account, or turn an existing account into a counsellor.
// Usage: npm run create-counsellor -- <email> "<Full Name>"
// A random password is printed once; give it to the counsellor privately.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/db.js';

const [emailArg, ...nameParts] = process.argv.slice(2);
const email = (emailArg || '').trim().toLowerCase();
const name = nameParts.join(' ').trim();

if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !name) {
  console.error('Usage: npm run create-counsellor -- <email> "<Full Name>"');
  process.exit(1);
}

const existing = await prisma.user.findUnique({ where: { email } });
if (existing) {
  await prisma.user.update({ where: { email }, data: { role: 'COUNSELLOR', name } });
  console.log(`${email} is now a counsellor (password unchanged).`);
} else {
  const password = crypto.randomBytes(9).toString('base64url');
  await prisma.user.create({
    data: { email, name, role: 'COUNSELLOR', emailVerifiedAt: new Date(), passwordHash: await bcrypt.hash(password, 10) },
  });
  console.log(`Created counsellor ${email}`);
  console.log(`Temporary password: ${password}`);
}
await prisma.$disconnect();
