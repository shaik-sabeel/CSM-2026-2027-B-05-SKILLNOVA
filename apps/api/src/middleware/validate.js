import { HttpError } from '../lib/http.js';

/**
 * Check req.body (or req.params / req.query) against a zod schema.
 * Bad input becomes a 400 with a readable message instead of a crash.
 * The parsed (cleaned) value replaces the original.
 */
export const validate = (schema, where = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[where] ?? {});
  if (!result.success) {
    const issues = result.error.issues.map(i => ({ field: i.path.join('.') || where, message: i.message }));
    const first = issues[0];
    return next(new HttpError(400, first.field ? `${first.field}: ${first.message}` : first.message, issues));
  }
  req[where] = result.data;
  next();
};
