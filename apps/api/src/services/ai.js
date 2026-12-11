import axios from 'axios';
import { config } from '../config.js';
import { HttpError } from '../lib/http.js';

const client = axios.create({ baseURL: config.aiUrl, timeout: 30000 });

/**
 * Call the Python AI service. A 4xx from it is passed on to the browser with
 * its message; anything else becomes a 502 "AI service unavailable".
 */
export async function callAi(path, body, label = 'AI service', { timeout } = {}) {
  try {
    const opts = timeout ? { timeout } : undefined;
    const res = body === undefined ? await client.get(path, opts) : await client.post(path, body, opts);
    return res.data;
  } catch (err) {
    const status = err.response?.status;
    if (status && status >= 400 && status < 500) {
      const detail = err.response.data?.detail;
      throw new HttpError(400, typeof detail === 'string' ? detail : `${label}: invalid request`);
    }
    throw new HttpError(502, `${label} is not available right now. Please try again in a moment.`);
  }
}

/** Same as callAi but returns `fallback` instead of throwing (for dashboard cards). */
export async function callAiOr(path, body, fallback) {
  try {
    return await callAi(path, body);
  } catch {
    return fallback;
  }
}
