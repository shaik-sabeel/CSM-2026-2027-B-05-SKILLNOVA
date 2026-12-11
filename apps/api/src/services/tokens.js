// One-time email tokens (password reset, email verification).
import crypto from 'node:crypto';
import { prisma } from '../db.js';

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

const LIFETIME_MS = {
  PASSWORD_RESET: 60 * 60 * 1000, // 1 hour
  EMAIL_VERIFY: 24 * 60 * 60 * 1000, // 24 hours
};

/** Create a new token (and cancel older unused ones of the same type). Returns the plain token for the link. */
export async function issueToken(userId, type) {
  const token = crypto.randomBytes(32).toString('base64url');
  await prisma.$transaction([
    prisma.authToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.authToken.create({
      data: { userId, type, tokenHash: hash(token), expiresAt: new Date(Date.now() + LIFETIME_MS[type]) },
    }),
  ]);
  return token;
}

/** Use a token once. Returns its row (with userId), or null if unknown, used or expired. */
export async function consumeToken(token, type) {
  if (typeof token !== 'string' || token.length < 20) return null;
  const row = await prisma.authToken.findUnique({ where: { tokenHash: hash(token) } });
  if (!row || row.type !== type || row.usedAt || row.expiresAt < new Date()) return null;
  // Mark used only if still unused (two clicks at once cannot both succeed).
  const { count } = await prisma.authToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  return count === 1 ? row : null;
}
