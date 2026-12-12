// One-time: encrypt journal entries and booking reasons saved before encryption was added.
// Safe to run many times (already encrypted rows are skipped). Usage: npm run encrypt-existing
import { prisma } from '../src/db.js';
import { encryptText, isEncrypted } from '../src/lib/crypto.js';

let done = 0;
for (const c of await prisma.checkIn.findMany({ where: { journalText: { not: null } }, select: { id: true, journalText: true } })) {
  if (!isEncrypted(c.journalText)) {
    await prisma.checkIn.update({ where: { id: c.id }, data: { journalText: encryptText(c.journalText) } });
    done++;
  }
}
for (const a of await prisma.appointment.findMany({ where: { reason: { not: null } }, select: { id: true, reason: true } })) {
  if (!isEncrypted(a.reason)) {
    await prisma.appointment.update({ where: { id: a.id }, data: { reason: encryptText(a.reason) } });
    done++;
  }
}
console.log(`Encrypted ${done} older text field(s).`);
await prisma.$disconnect();
