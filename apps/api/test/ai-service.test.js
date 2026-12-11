import { describe, expect, it } from 'vitest';
import { callAi, callAiOr } from '../src/services/ai.js';
import { HttpError } from '../src/lib/http.js';

describe('AI service client', () => {
  it('turns an outage into a 502 with a friendly message', async () => {
    const err = await callAi('/ai/tutor/chat', { query: 'x' }, 'AI Tutor').catch(e => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(502);
    expect(err.message).toMatch(/AI Tutor is not available/);
  });

  it('returns the fallback for dashboard cards when the AI service is down', async () => {
    expect(await callAiOr('/ai/burnout/predict', {}, null)).toBeNull();
  });
});
