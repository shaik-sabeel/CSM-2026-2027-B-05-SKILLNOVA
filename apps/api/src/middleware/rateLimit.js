import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

const handler = (_req, res, _next, options) =>
  res.status(429).json({ error: `Too many attempts. Please wait ${Math.ceil(options.windowMs / 1000)} seconds and try again.` });

/** Login: wrong passwords limited per IP + email, so one person guessing passwords is stopped without blocking a whole campus Wi-Fi. */
export const loginLimiter = rateLimit({
  ...config.authRateLimit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `${req.ip}|${String(req.body?.email || '').trim().toLowerCase()}`,
  // Only failed attempts count: logging in correctly a few times never locks anyone out.
  skipSuccessfulRequests: true,
  handler,
});

/** Whole API: a generous cap per IP so one client cannot flood the server. */
export const apiLimiter = rateLimit({
  windowMs: 60_000,
  max: Number(process.env.API_RATE_LIMIT || 300),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'Too many requests. Please slow down for a minute.' }),
});

/** AI features cost provider quota: one shared budget per student (tutor, roadmap, quiz, interview, resume, Guru). */
export const aiLimiter = rateLimit({
  windowMs: 10 * 60_000,
  max: Number(process.env.AI_RATE_LIMIT || 60),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  handler: (_req, res) => res.status(429).json({ error: 'You have used the AI features a lot in the last few minutes. Please wait a little and try again.' }),
});

/** Feedback: 10 per hour per person. */
export const feedbackLimiter = rateLimit({
  windowMs: 60 * 60_000,
  max: Number(process.env.FEEDBACK_RATE_LIMIT || 10),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  handler: (_req, res) => res.status(429).json({ error: 'Thank you! You have sent a lot of feedback this hour. Please try again later.' }),
});

/** Sign-up, forgot-password, resend-verification: limited per IP. */
export const emailActionLimiter = rateLimit({
  windowMs: config.authRateLimit.windowMs,
  max: config.authRateLimit.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
});
