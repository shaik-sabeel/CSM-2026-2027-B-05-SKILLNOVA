import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, setSessionCookie, clearSessionCookie } from '../middleware/auth.js';
import { emailActionLimiter, loginLimiter } from '../middleware/rateLimit.js';
import { publicUser } from '../lib/present.js';
import { issueToken, consumeToken } from '../services/tokens.js';
import { sendMail, templates } from '../services/mail.js';

const router = Router();

const email = z.string().trim().toLowerCase().email('enter a valid email address').max(200);
export const passwordRule = z.string().min(8, 'use at least 8 characters').max(200);
const token = z.string().trim().min(20, 'this link is not valid').max(200);

const registerSchema = z.object({
  name: z.string().trim().max(80).optional().default(''),
  email,
  password: passwordRule,
  targetRole: z.string().trim().max(80).optional(),
  // A "role" field from the browser is ignored on purpose: sign-up always makes a
  // student. Counsellor accounts are made with `npm run create-counsellor`.
}).passthrough();
const loginSchema = z.object({ email, password: z.string().min(1, 'password is required').max(200) });
const forgotSchema = z.object({ email });
const resetSchema = z.object({ token, password: passwordRule });
const verifySchema = z.object({ token });

/** "jane.doe@x.com" -> "Jane Doe" when no name is given. */
function nameFromEmail(addr) {
  return addr.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim() || 'Student';
}

async function sendVerification(user) {
  const t = await issueToken(user.id, 'EMAIL_VERIFY');
  const link = `${config.appUrl}/verify-email?token=${encodeURIComponent(t)}`;
  await sendMail({ to: user.email, ...templates.verifyEmail(user.name, link) });
}

router.post('/register', emailActionLimiter, validate(registerSchema), ah(async (req, res) => {
  const { name, email: addr, password, targetRole } = req.body;
  const exists = await prisma.user.findUnique({ where: { email: addr } });
  if (exists) throw new HttpError(409, 'An account with this email already exists.');

  const user = await prisma.user.create({
    data: {
      email: addr,
      name: name && !name.includes('@') ? name : nameFromEmail(addr),
      passwordHash: await bcrypt.hash(password, 10),
      role: 'STUDENT',
      targetRole: targetRole || 'Software Engineer',
    },
  });
  await sendVerification(user);
  setSessionCookie(res, user);
  res.status(201).json({ user: publicUser(user) });
}));

router.post('/login', loginLimiter, validate(loginSchema), ah(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  // Same message for "no such user" and "wrong password", so emails cannot be guessed.
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password.');
  }
  setSessionCookie(res, user);
  res.json({ user: publicUser(user) });
}));

// Log out on this browser. Works even if the session already expired.
router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ message: 'Logged out.' });
});

// Log out on every device (e.g. after using a shared computer).
router.post('/logout-all', requireAuth, ah(async (req, res) => {
  await prisma.user.update({ where: { id: req.user.id }, data: { tokenVersion: { increment: 1 } } });
  clearSessionCookie(res);
  res.json({ message: 'Logged out on all devices.' });
}));

router.get('/me', requireAuth, (req, res) => {
  res.json(publicUser(req.user));
});

// Like /me, but "nobody is logged in" is a normal 200 answer ({ user: null }),
// so the web app's start-up check does not show up as an error in the browser.
router.get('/session', (req, res, next) => {
  const hasSession = req.cookies?.[config.cookieName] || (req.headers.authorization || '').startsWith('Bearer ');
  if (!hasSession) return res.json({ user: null });
  requireAuth(req, res, (err) => {
    if (err) {
      if (err.status === 401) { clearSessionCookie(res); return res.json({ user: null }); }
      return next(err);
    }
    res.json({ user: publicUser(req.user) });
  });
});

// Always the same answer, so nobody can find out which emails have accounts.
router.post('/forgot-password', emailActionLimiter, validate(forgotSchema), ah(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (user) {
    const t = await issueToken(user.id, 'PASSWORD_RESET');
    const link = `${config.appUrl}/reset-password?token=${encodeURIComponent(t)}`;
    await sendMail({ to: user.email, ...templates.passwordReset(user.name, link) });
  }
  res.json({ message: 'If an account exists for that email, we have sent a link to reset the password.' });
}));

router.post('/reset-password', emailActionLimiter, validate(resetSchema), ah(async (req, res) => {
  const row = await consumeToken(req.body.token, 'PASSWORD_RESET');
  if (!row) throw new HttpError(400, 'This reset link is invalid, already used or expired. Please ask for a new one.');
  await prisma.user.update({
    where: { id: row.userId },
    data: {
      passwordHash: await bcrypt.hash(req.body.password, 10),
      tokenVersion: { increment: 1 }, // log out every old session
      // Getting the reset email proves they own the address.
      emailVerifiedAt: new Date(),
    },
  });
  clearSessionCookie(res);
  res.json({ message: 'Your password has been changed. Please log in with the new password.' });
}));

router.post('/verify-email', validate(verifySchema), ah(async (req, res) => {
  const row = await consumeToken(req.body.token, 'EMAIL_VERIFY');
  if (!row) throw new HttpError(400, 'This confirmation link is invalid, already used or expired.');
  await prisma.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } });
  res.json({ message: 'Thank you, your email is confirmed.' });
}));

router.post('/resend-verification', requireAuth, emailActionLimiter, ah(async (req, res) => {
  if (req.user.emailVerifiedAt) return res.json({ message: 'Your email is already confirmed.' });
  await sendVerification(req.user);
  res.json({ message: `We sent a new confirmation link to ${req.user.email}.` });
}));

export default router;
