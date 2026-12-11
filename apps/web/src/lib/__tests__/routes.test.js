import { describe, expect, it } from 'vitest';
import { TAB_PATHS, homeFor, tabForPath } from '../routes';

describe('routes', () => {
  it('maps every tab to a path and back', () => {
    for (const [tab, path] of Object.entries(TAB_PATHS)) expect(tabForPath(path)).toBe(tab);
  });
  it('matches sub-paths but not look-alikes', () => {
    expect(tabForPath('/roadmaps/abc')).toBe('roadmap');
    expect(tabForPath('/roadmapsX')).toBeNull();
    expect(tabForPath('/nope')).toBeNull();
  });
  it('sends each role to its own home', () => {
    expect(homeFor({ role: 'counsellor' })).toBe('/counsellor');
    expect(homeFor({ role: 'student' })).toBe('/dashboard');
  });
});
