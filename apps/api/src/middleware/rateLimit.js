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

/** Sign-up, forgot-password, resend-verification: limited per IP. */
export const emailActionLimiter = rateLimit({
  windowMs: config.authRateLimit.windowMs,
  max: config.authRateLimit.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
});
