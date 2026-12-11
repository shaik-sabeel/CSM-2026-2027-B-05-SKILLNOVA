import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { HttpError, ah } from '../lib/http.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
// Browsers cannot add this header to a request from another website without our
// CORS permission, so requiring it on changes blocks cross-site request forgery.
export const CSRF_HEADER = 'x-requested-with';

export function signToken(user) {
  return jwt.sign({ id: user.id, v: user.tokenVersion ?? 0 }, config.jwtSecret, {
    expiresIn: `${config.sessionDays}d`,
  });
}

const cookieOptions = () => ({
  httpOnly: true, // page JavaScript cannot read it (protects against stolen tokens via XSS)
  secure: config.cookieSecure, // HTTPS only (in production)
  sameSite: 'lax',
  path: '/api',
  maxAge: config.sessionDays * 24 * 60 * 60 * 1000,
});

/** Log the user in on this browser. */
export function setSessionCookie(res, user) {
  res.cookie(config.cookieName, signToken(user), cookieOptions());
}

export function clearSessionCookie(res) {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(config.cookieName, opts);
}

/**
 * Requires a logged-in user. The session comes from the httpOnly cookie
 * (browser) or an "Authorization: Bearer" header (scripts, tests).
 * The user is re-read from the database every time, so a deleted account,
 * a role change or "log out everywhere" takes effect at once.
 */
export const requireAuth = ah(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : null;
  const cookie = req.cookies?.[config.cookieName];
  const token = bearer || cookie;
  if (!token) throw new HttpError(401, 'Please log in first.');

  if (!bearer && !SAFE_METHODS.has(req.method) && !req.get(CSRF_HEADER)) {
    throw new HttpError(403, 'Request blocked: missing security header. Please reload the page.');
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }

  const user = await prisma.user.findUnique({ where: { id: payload.id } });
  if (!user) throw new HttpError(401, 'This account no longer exists.');
  if ((payload.v ?? 0) !== user.tokenVersion) {
    throw new HttpError(401, 'You were logged out. Please log in again.');
  }
  req.user = user;
  next();
});

/** Only the listed roles may continue. Use after requireAuth. */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new HttpError(403, 'You do not have access to this page.'));
  }
  next();
};
