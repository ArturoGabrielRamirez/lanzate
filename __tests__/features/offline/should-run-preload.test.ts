/**
 * shouldRunPreload / shouldSkipCatalog Tests
 *
 * The preload runs the first time, when the owner, the stores or the locale changed, after 6 h, when forced, and
 * when the clock was set back. The catalog is skipped with `saveData` or a 2g connection.
 */

import { describe, expect, it } from 'bun:test';

import { PRELOAD_MIN_INTERVAL_MS } from '@/features/offline/constants/offline.constants';
import { shouldRunPreload, shouldSkipCatalog } from '@/features/offline/utils/should-run-preload';

const NOW = Date.parse('2026-12-05T12:00:00.000Z');
const lastStatus = {
  ownerId: 'u1',
  locale: 'es' as const,
  storeIds: ['s1', 's2'],
  finishedAt: new Date(NOW - 60 * 60 * 1000).toISOString(),
};
const base = { now: NOW, lastStatus, ownerId: 'u1', locale: 'es' as const, storeIds: ['s1', 's2'] };

describe('shouldRunPreload', () => {
  it('nothing saved yet: runs', () => {
    expect(shouldRunPreload({ ...base, lastStatus: null })).toBe(true);
  });

  it('fresh (1 h), same owner, locale and stores: does not run', () => {
    expect(shouldRunPreload(base)).toBe(false);
  });

  it('the store ids in another order are the same set: does not run', () => {
    expect(shouldRunPreload({ ...base, storeIds: ['s2', 's1'] })).toBe(false);
  });

  it('force ignores the interval', () => {
    expect(shouldRunPreload({ ...base, force: true })).toBe(true);
  });

  it('another owner, another locale, a store added or removed: runs', () => {
    expect(shouldRunPreload({ ...base, ownerId: 'u2' })).toBe(true);
    expect(shouldRunPreload({ ...base, locale: 'en' })).toBe(true);
    expect(shouldRunPreload({ ...base, storeIds: ['s1', 's2', 's3'] })).toBe(true);
    expect(shouldRunPreload({ ...base, storeIds: ['s1'] })).toBe(true);
  });

  it('exactly 6 h and beyond: runs; one millisecond before: does not', () => {
    const at = (age: number) => ({ ...base, lastStatus: { ...lastStatus, finishedAt: new Date(NOW - age).toISOString() } });

    expect(shouldRunPreload(at(PRELOAD_MIN_INTERVAL_MS - 1))).toBe(false);
    expect(shouldRunPreload(at(PRELOAD_MIN_INTERVAL_MS))).toBe(true);
    expect(shouldRunPreload(at(PRELOAD_MIN_INTERVAL_MS + 1))).toBe(true);
  });

  it('a custom minimum interval is honored', () => {
    expect(shouldRunPreload({ ...base, minIntervalMs: 30 * 60 * 1000 })).toBe(true);
  });

  it('a clock set back (finished in the future) or an unreadable date counts as old: runs', () => {
    expect(shouldRunPreload({ ...base, lastStatus: { ...lastStatus, finishedAt: new Date(NOW + 1000).toISOString() } })).toBe(true);
    expect(shouldRunPreload({ ...base, lastStatus: { ...lastStatus, finishedAt: 'nope' } })).toBe(true);
  });
});

describe('shouldSkipCatalog', () => {
  it('no connection hints (Safari, Firefox): does not skip', () => {
    expect(shouldSkipCatalog(null)).toBe(false);
    expect(shouldSkipCatalog(undefined)).toBe(false);
    expect(shouldSkipCatalog({})).toBe(false);
  });

  it('saveData skips, whatever the type', () => {
    expect(shouldSkipCatalog({ saveData: true })).toBe(true);
    expect(shouldSkipCatalog({ saveData: true, effectiveType: '4g' })).toBe(true);
  });

  it('2g and slow-2g skip; 3g and 4g do not', () => {
    expect(shouldSkipCatalog({ effectiveType: '2g' })).toBe(true);
    expect(shouldSkipCatalog({ effectiveType: 'slow-2g' })).toBe(true);
    expect(shouldSkipCatalog({ effectiveType: '3g' })).toBe(false);
    expect(shouldSkipCatalog({ effectiveType: '4g', saveData: false })).toBe(false);
  });
});
