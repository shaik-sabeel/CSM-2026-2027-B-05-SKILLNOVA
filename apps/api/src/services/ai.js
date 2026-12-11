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

/** Send a raw upload (audio, PDF) to the AI service; its 4xx/5xx messages are passed on. */
export async function forwardRaw(path, buffer, contentType, unavailable = 'This service is not available right now. Please try again.') {
  try {
    const res = await client.post(path, buffer, { headers: { 'Content-Type': contentType }, timeout: 90000, maxBodyLength: 11 * 1024 * 1024 });
    return res.data;
  } catch (err) {
    const status = err.response?.status;
    const detail = err.response?.data?.detail;
    if (status && typeof detail === 'string') throw new HttpError(status === 503 || status >= 500 ? 502 : status, detail);
    throw new HttpError(502, unavailable);
  }
}

export const forwardAudio = (path, buffer, contentType) =>
  forwardRaw(path, buffer, contentType, 'Speech-to-text is not available right now. Please type your answer.');

/** Same as callAi but returns `fallback` instead of throwing (for dashboard cards). */
export async function callAiOr(path, body, fallback) {
  try {
    return await callAi(path, body);
  } catch {
    return fallback;
  }
}
