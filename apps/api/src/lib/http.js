// Small helpers shared by all routes.

/** An error with an HTTP status, turned into a JSON reply by the error handler. */
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Wrap an async route so a thrown error reaches the error handler (Express 4 does not do this). */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
