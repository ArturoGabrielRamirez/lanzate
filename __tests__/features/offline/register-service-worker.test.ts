/**
 * Service worker registration Tests
 *
 * `shouldCheckForServiceWorkerUpdate` decides when the page asks the browser for a new `sw.js`: only online,
 * the first time or after the interval (1 hour by default).
 */

import { describe, expect, it } from 'bun:test';

import { SW_UPDATE_CHECK_INTERVAL_MS } from '@/features/offline/constants/offline.constants';
import { shouldCheckForServiceWorkerUpdate } from '@/features/offline/utils/register-service-worker';

const HOUR = 60 * 60 * 1000;
const NOW = 1_700_000_000_000;

describe('shouldCheckForServiceWorkerUpdate', () => {
  it('the interval is one hour', () => {
    expect(SW_UPDATE_CHECK_INTERVAL_MS).toBe(HOUR);
  });

  it('never when offline, even the first time or after a long time', () => {
    expect(shouldCheckForServiceWorkerUpdate(NOW, null, false)).toBe(false);
    expect(shouldCheckForServiceWorkerUpdate(NOW, NOW - 10 * HOUR, false)).toBe(false);
  });

  it('first time (never checked) with connection: yes', () => {
    expect(shouldCheckForServiceWorkerUpdate(NOW, null, true)).toBe(true);
  });

  it('before one hour: no', () => {
    expect(shouldCheckForServiceWorkerUpdate(NOW, NOW - 1, true)).toBe(false);
    expect(shouldCheckForServiceWorkerUpdate(NOW, NOW, true)).toBe(false);
    expect(shouldCheckForServiceWorkerUpdate(NOW, NOW - HOUR + 1, true)).toBe(false);
  });

  it('exactly one hour and more with connection: yes', () => {
    expect(shouldCheckForServiceWorkerUpdate(NOW, NOW - HOUR, true)).toBe(true);
    expect(shouldCheckForServiceWorkerUpdate(NOW, NOW - 5 * HOUR, true)).toBe(true);
  });

  it('a custom interval is honored', () => {
    expect(shouldCheckForServiceWorkerUpdate(NOW, NOW - 999, true, 1000)).toBe(false);
    expect(shouldCheckForServiceWorkerUpdate(NOW, NOW - 1000, true, 1000)).toBe(true);
  });
});
