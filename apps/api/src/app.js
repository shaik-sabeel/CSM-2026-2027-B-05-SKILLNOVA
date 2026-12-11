import express from 'express';
import cors from 'cors';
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

/** Build the Express app (kept separate from listen() so tests can use it). */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors(config.corsOrigins.length ? { origin: config.corsOrigins } : {}));
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  // Public
  app.use('/api/auth', authRoutes);

  // Everything below needs a logged-in user
  app.use('/api', requireAuth);
  app.use('/api/users', userRoutes);
  app.use('/api/roadmaps', roadmapRoutes);
  app.use('/api/planner', replanRouter);
  app.use('/api/counsellor', requireRole('COUNSELLOR'), counsellorRoutes);
  app.use('/api', wellbeingRoutes);
  app.use('/api', careerRoutes);
  app.use('/api', dashboardRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
