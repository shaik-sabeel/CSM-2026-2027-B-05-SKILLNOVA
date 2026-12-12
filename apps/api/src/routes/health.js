// Health checks for monitoring (Uptime Kuma, Docker, load balancers).
//   GET /api/health        -> the API process is up (cheap)
//   GET /api/health/ready  -> database and AI service checked; 503 if the database is down
// Only yes/no answers: no versions of libraries, keys or user data.
import { Router } from 'express';
import axios from 'axios';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { reminderStatus } from '../services/notify.js';

const router = Router();
const started = Date.now();

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

router.get('/', (_req, res) => res.json({ status: 'ok' }));

router.get('/ready', async (_req, res) => {
  const [db, ai] = await Promise.all([
    withTimeout(prisma.$queryRaw`SELECT 1`, 3000).then(() => true, () => false),
    axios.get(config.aiUrl + '/', { timeout: 3000 }).then(r => ({
      ok: r.data?.status === 'online',
      llm: !!r.data?.llm?.enabled,
      knowledge_base: !!r.data?.knowledge_base?.loaded,
    }), () => ({ ok: false })),
  ]);
  const remindersStale = reminderStatus.started && (!reminderStatus.lastRun || Date.now() - reminderStatus.lastRun > 45 * 60_000) && Date.now() - started > 5 * 60_000;
  // AI down = "degraded": the app still works with simpler built-in answers.
  const status = !db ? 'down' : (!ai.ok || remindersStale) ? 'degraded' : 'ok';
  res.status(db ? 200 : 503).json({
    status,
    db,
    ai,
    reminders: { on: reminderStatus.started, last_run: reminderStatus.lastRun ? new Date(reminderStatus.lastRun).toISOString() : null, last_error: !!reminderStatus.lastError },
    uptime_s: Math.round((Date.now() - started) / 1000),
  });
});

export default router;
