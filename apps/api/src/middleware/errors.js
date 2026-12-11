import { HttpError } from '../lib/http.js';
import { config } from '../config.js';

export function notFound(req, _res, next) {
  next(new HttpError(404, `No such endpoint: ${req.method} ${req.path}`));
}

// Every error ends here and becomes { error, details? } JSON.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'This upload is too large.' });
  }
  const status = err instanceof HttpError ? err.status : 500;
  if (status >= 500 && !config.isTest) console.error(err);
  res.status(status).json({
    error: status >= 500 ? 'Something went wrong on the server.' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}
