import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { HttpError, ah } from '../lib/http.js';

export function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

/**
 * Requires a valid login token. Loads the user from the database on every
 * request, so a deleted account or a changed role takes effect at once.
 */
export const requireAuth = ah(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please log in first.');

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }

  const user = await prisma.user.findUnique({ where: { id: payload.id } });
  if (!user) throw new HttpError(401, 'This account no longer exists.');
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
