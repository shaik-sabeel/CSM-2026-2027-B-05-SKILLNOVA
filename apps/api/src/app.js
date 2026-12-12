import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import healthRoutes from './routes/health.js';
import { requestLogger } from './lib/monitoring.js';
import helmet from 'helmet';
import { aiLimiter, apiLimiter } from './middleware/rateLimit.js';
import { config } from './config.js';
import { requireAuth, requireRole } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import roadmapRoutes, { replanRouter } from './routes/roadmaps.js';
import wellbeingRoutes from './routes/wellbeing.js';
import careerRoutes from './routes/career.js';
import dashboardRoutes from './routes/dashboard.js';
import counsellorRoutes from './routes/counsellor.js';
import quizRoutes from './routes/quizzes.js';
import codingRoutes from './routes/coding.js';
import resumeRoutes from './routes/resume.js';
import applicationRoutes from './routes/applications.js';
import supportRoutes from './routes/support.js';
import notificationRoutes from './routes/notifications.js';
import feedbackRoutes from './routes/feedback.js';

/** Build the Express app (kept separate from listen() so tests can use it). */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);

  // Which websites may call the API with the login cookie.
  //  - CORS_ORIGINS set: only those.
  //  - not set, production: none (the web app is served from the same site by nginx).
  //  - not set, development: any localhost / 127.0.0.1 port.
  const devOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
  const origin = config.corsOrigins.length
    ? config.corsOrigins
    : config.isProduction ? false : (o, cb) => cb(null, !o || devOrigin.test(o));
  // Security headers (JSON API: no page to frame or script).
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }, crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(requestLogger);
  app.use(cors({ origin, credentials: true }));
  app.use('/api', apiLimiter);
  app.use(cookieParser());
  app.use(express.json({ limit: '200kb' }));

  app.use('/api/health', healthRoutes);

  // Public
  app.use('/api/auth', authRoutes);

  // Everything below needs a logged-in user
  app.use('/api', requireAuth);
  // One AI budget per student across the features that call the AI service.
  for (const path of ['/api/tutor/chat', '/api/interview/questions', '/api/interview/evaluate', '/api/interview/transcribe',
    '/api/resume/analyze', '/api/repo/analyze', '/api/mental-guru/chat', '/api/quizzes/start']) {
    app.post(path, aiLimiter);
  }
  app.post('/api/roadmaps', aiLimiter);
  app.use('/api/users', userRoutes);
  app.use('/api/roadmaps', roadmapRoutes);
  app.use('/api/quizzes', quizRoutes);
  app.use('/api/coding', codingRoutes);
  app.use('/api/resume', resumeRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/support', supportRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/planner', replanRouter);
  app.use('/api/counsellor', requireRole('COUNSELLOR'), counsellorRoutes);
  app.use('/api', wellbeingRoutes);
  app.use('/api', careerRoutes);
  app.use('/api', dashboardRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
