// Logs, request timing and optional error reporting (Sentry).
// Privacy: logs and error reports never include request bodies, query strings,
// cookies or names: only method, route shape, status and timing.
import { config } from '../config.js';

const json = process.env.LOG_FORMAT ? process.env.LOG_FORMAT === 'json' : config.isProduction;

/** One log line: JSON in production (easy to search), short text in development. */
export function log(level, msg, fields = {}) {
  if (config.isTest) return;
  const line = json
    ? JSON.stringify({ t: new Date().toISOString(), level, msg, ...fields })
    : `[${level}] ${msg}${Object.keys(fields).length ? ' ' + JSON.stringify(fields) : ''}`;
  (level === 'error' ? console.error : console.log)(line);
}

/** /api/roadmaps/ck9x.../topics/42 -> /api/roadmaps/:id/topics/:id (no ids, no query string in logs). */
export const routeShape = (path) => path.split('?')[0]
  .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, '/:id')
  .replace(/\/c[a-z0-9]{20,}/g, '/:id')
  .replace(/\/\d+(?=\/|$)/g, '/:id');

/** Logs every API request (except health checks) with its time. LOG_REQUESTS=off turns it off. */
export function requestLogger(req, res, next) {
  if (process.env.LOG_REQUESTS === 'off' || req.path.startsWith('/api/health')) return next();
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const level = res.statusCode >= 500 ? 'error' : (res.statusCode >= 400 || ms > 5000) ? 'warn' : 'info';
    log(level, 'request', { method: req.method, route: routeShape(req.originalUrl), status: res.statusCode, ms: Math.round(ms) });
  });
  next();
}

let sentry = null;

/** Turn on Sentry only when SENTRY_DSN is set. Nothing personal is sent. */
export async function initErrorReporting() {
  if (!process.env.SENTRY_DSN || config.isTest) return false;
  sentry = await import('@sentry/node');
  sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT || (config.isProduction ? 'production' : 'development'),
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend(event) {
      if (event.request) {
        event.request = { method: event.request.method, url: event.request.url && routeShape(new URL(event.request.url, 'http://x').pathname) };
      }
      delete event.user;
      return event;
    },
  });
  log('info', 'error reporting on (Sentry)');
  return true;
}

export function reportError(err, req) {
  log('error', err?.message || 'error', { route: req ? routeShape(req.originalUrl) : undefined, stack: err?.stack?.split('\n').slice(0, 6).join(' | ') });
  if (sentry) sentry.captureException(err, { tags: req ? { route: routeShape(req.originalUrl), method: req.method } : undefined });
}
