import dotenv from 'dotenv';

dotenv.config();

const isTest = process.env.NODE_ENV === 'test';

export const config = {
  port: Number(process.env.PORT || 5000),
  aiUrl: process.env.PYTHON_AI_URL || 'http://127.0.0.1:8000',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: '7d',
  // Comma-separated list of web origins allowed to call the API. Empty = allow all (dev only).
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
  // Fewer than this many students in a group and the counsellor sees no breakdown.
  kAnonymity: 5,
  isTest,
  // Pilot study: PILOT_MODE=on asks every user once for consent to take part.
  pilot: { active: process.env.PILOT_MODE === 'on' },
  isProduction: process.env.NODE_ENV === 'production',

  // Session cookie (httpOnly, so page JavaScript can never read the token)
  cookieName: 'sn_session',
  // HTTPS-only cookie. Default: on in production. Set COOKIE_SECURE=false only for a plain-HTTP test setup.
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production',
  sessionDays: 7,
  // Behind nginx / a load balancer, so req.ip and "secure" cookies work.
  trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY : false,

  // Links in emails point here (the web app, not the API)
  appUrl: (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  // e.g. smtp://user:pass@smtp-relay.brevo.com:587  (empty = print emails to the server log in dev)
  smtpUrl: process.env.SMTP_URL || '',
  mailFrom: process.env.MAIL_FROM || 'Skill Nova <no-reply@skillnova.local>',

  // Login / sign-up / reset attempts allowed per IP (and per email for login)
  authRateLimit: { windowMs: 60_000, max: Number(process.env.AUTH_RATE_LIMIT || 5) },
};

if (process.env.NODE_ENV === 'production' && config.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set to a random value of at least 32 characters in production.');
}
if (!config.jwtSecret) {
  config.jwtSecret = 'dev-only-insecure-secret';
  if (!isTest) console.warn('WARNING: JWT_SECRET is not set; using an insecure dev secret. Set it in apps/api/.env.');
}
