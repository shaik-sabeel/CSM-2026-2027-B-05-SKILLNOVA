import { describe, expect, it } from 'vitest';
import { latestWellbeing } from '../queries';
import { errorMessage } from '../../services/api';

describe('latestWellbeing', () => {
  it('is Unassessed with no check-ins', () => {
    expect(latestWellbeing([])).toEqual({ band: 'Unassessed', score: null });
    expect(latestWellbeing(undefined)).toEqual({ band: 'Unassessed', score: null });
  });
  it('uses the newest check-in', () => {
    const list = [
      { wellbeing_analysis: { band: 'Green', wbi_score: 10 } },
      { wellbeing_analysis: { band: 'Red', wbi_score: 80 } },
    ];
    expect(latestWellbeing(list)).toEqual({ band: 'Red', score: 80 });
  });
});

describe('errorMessage', () => {
  it('prefers the server message', () => {
    expect(errorMessage({ response: { data: { error: 'Nope' } } })).toBe('Nope');
  });
  it('explains timeouts and offline servers', () => {
    expect(errorMessage({ code: 'ECONNABORTED' })).toMatch(/too long/);
    expect(errorMessage({ request: {} })).toMatch(/Cannot reach/);
  });
});
