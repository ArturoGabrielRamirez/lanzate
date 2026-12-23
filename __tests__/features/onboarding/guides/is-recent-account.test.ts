/** isRecentAccount: account younger than 14 days (decision D1). */

import { describe, expect, it } from 'bun:test';

import { GUIDE_NEW_ACCOUNT_WINDOW_MS } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { isRecentAccount } from '@/features/onboarding/guides/utils/is-recent-account';

const NOW = new Date('2026-12-12T12:00:00Z').getTime();

describe('isRecentAccount', () => {
  it('window is 14 days', () => {
    expect(GUIDE_NEW_ACCOUNT_WINDOW_MS).toBe(14 * 24 * 60 * 60 * 1000);
  });

  it('is true for an account created today and 13 days ago', () => {
    expect(isRecentAccount(new Date(NOW), NOW)).toBe(true);
    expect(isRecentAccount(new Date(NOW - 13 * 86_400_000), NOW)).toBe(true);
  });

  it('is false exactly at 14 days (strict) and beyond', () => {
    expect(isRecentAccount(new Date(NOW - GUIDE_NEW_ACCOUNT_WINDOW_MS), NOW)).toBe(false);
    expect(isRecentAccount(new Date(NOW - 15 * 86_400_000), NOW)).toBe(false);
  });

  it('is true one millisecond inside the window', () => {
    expect(isRecentAccount(new Date(NOW - GUIDE_NEW_ACCOUNT_WINDOW_MS + 1), NOW)).toBe(true);
  });

  it('accepts ISO strings', () => {
    expect(isRecentAccount('2026-12-10T00:00:00Z', NOW)).toBe(true);
    expect(isRecentAccount('2026-01-01T00:00:00Z', NOW)).toBe(false);
  });

  it('null, undefined, empty and unreadable dates are not recent', () => {
    expect(isRecentAccount(null, NOW)).toBe(false);
    expect(isRecentAccount(undefined, NOW)).toBe(false);
    expect(isRecentAccount('', NOW)).toBe(false);
    expect(isRecentAccount('not-a-date', NOW)).toBe(false);
    expect(isRecentAccount(new Date('invalid'), NOW)).toBe(false);
  });

  it('uses Date.now() when no clock is given', () => {
    expect(isRecentAccount(new Date())).toBe(true);
  });
});
