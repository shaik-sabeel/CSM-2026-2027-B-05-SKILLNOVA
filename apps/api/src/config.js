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
};

if (process.env.NODE_ENV === 'production' && config.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set to a random value of at least 32 characters in production.');
}
if (!config.jwtSecret) {
  config.jwtSecret = 'dev-only-insecure-secret';
  if (!isTest) console.warn('WARNING: JWT_SECRET is not set; using an insecure dev secret. Set it in apps/api/.env.');
}
