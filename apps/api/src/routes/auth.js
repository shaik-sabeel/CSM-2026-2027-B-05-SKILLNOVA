import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { publicUser } from '../lib/present.js';

const router = Router();

const email = z.string().trim().toLowerCase().email('enter a valid email address').max(200);

const registerSchema = z.object({
  name: z.string().trim().max(80).optional().default(''),
  email,
  password: z.string().min(8, 'use at least 8 characters').max(200),
  targetRole: z.string().trim().max(80).optional(),
  // A "role" field from the browser is ignored on purpose: sign-up always makes a
  // student. Counsellor accounts are made with `npm run create-counsellor`.
}).passthrough();

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'password is required').max(200),
});

/** "jane.doe@x.com" -> "Jane Doe" when no name is given. */
function nameFromEmail(addr) {
  return addr.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim() || 'Student';
}

router.post('/register', validate(registerSchema), ah(async (req, res) => {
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
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

router.post('/login', validate(loginSchema), ah(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  // Same message for "no such user" and "wrong password", so emails cannot be guessed.
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password.');
  }
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get('/me', requireAuth, (req, res) => {
  res.json(publicUser(req.user));
});

export default router;
