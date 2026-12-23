/**
 * onboarding-storage (first-time guidance, stage 1)
 *
 * - mark / read / clear of the per-user flag, key format unchanged;
 * - same-tab and cross-tab (storage event) notification, and unsubscribe;
 * - localStorage that throws: dismiss still closes (in-memory Set), reset reopens.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import {
  clearOnboardingCompleted,
  isOnboardingCompleted,
  markOnboardingCompleted,
  subscribeOnboardingCompleted,
} from '@/features/onboarding/utils/onboarding-storage';

const realStorageDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');

function breakLocalStorage() {
  const thrower = () => {
    throw new Error('storage blocked');
  };
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: { getItem: thrower, setItem: thrower, removeItem: thrower },
  });
}

afterEach(() => {
  if (realStorageDescriptor) Object.defineProperty(window, 'localStorage', realStorageDescriptor);
  window.localStorage.clear();
});

describe('onboarding-storage (working localStorage)', () => {
  it('is not completed until marked, and the key keeps its format', () => {
    expect(isOnboardingCompleted('dashboard', 'u-1')).toBe(false);
    markOnboardingCompleted('dashboard', 'u-1');
    expect(isOnboardingCompleted('dashboard', 'u-1')).toBe(true);
    expect(window.localStorage.getItem('onboarding-tour-completed-dashboard-u-1')).toBe('1');
  });

  it('is per user and per tour', () => {
    markOnboardingCompleted('dashboard', 'u-2');
    expect(isOnboardingCompleted('dashboard', 'u-3')).toBe(false);
    expect(isOnboardingCompleted('operations', 'u-2')).toBe(false);
  });

  it('clear removes the flag', () => {
    markOnboardingCompleted('guide-welcome-dialog', 'u-4');
    clearOnboardingCompleted('guide-welcome-dialog', 'u-4');
    expect(isOnboardingCompleted('guide-welcome-dialog', 'u-4')).toBe(false);
    expect(window.localStorage.getItem('onboarding-tour-completed-guide-welcome-dialog-u-4')).toBeNull();
  });

  it('mark and clear notify a subscriber in the same tab; unsubscribe stops it', () => {
    let calls = 0;
    const unsubscribe = subscribeOnboardingCompleted(() => {
      calls += 1;
    });
    markOnboardingCompleted('dashboard', 'u-5');
    clearOnboardingCompleted('dashboard', 'u-5');
    expect(calls).toBe(2);
    unsubscribe();
    markOnboardingCompleted('dashboard', 'u-5');
    expect(calls).toBe(2);
  });

  it('notifies on the native storage event (other tabs)', () => {
    let calls = 0;
    const unsubscribe = subscribeOnboardingCompleted(() => {
      calls += 1;
    });
    window.dispatchEvent(new window.Event('storage'));
    unsubscribe();
    expect(calls).toBe(1);
  });
});

describe('onboarding-storage (localStorage throws)', () => {
  it('reading does not throw and says "not completed"', () => {
    breakLocalStorage();
    expect(isOnboardingCompleted('dashboard', 'u-throw-1')).toBe(false);
  });

  it('dismiss (mark) does not throw and still closes for this session (memory Set)', () => {
    breakLocalStorage();
    expect(() => markOnboardingCompleted('guide-welcome-dialog', 'u-throw-2')).not.toThrow();
    expect(isOnboardingCompleted('guide-welcome-dialog', 'u-throw-2')).toBe(true);
  });

  it('mark still notifies subscribers when storage throws', () => {
    breakLocalStorage();
    let calls = 0;
    const unsubscribe = subscribeOnboardingCompleted(() => {
      calls += 1;
    });
    markOnboardingCompleted('guide-welcome-dialog', 'u-throw-3');
    unsubscribe();
    expect(calls).toBe(1);
  });

  it('reset (clear) does not throw and reopens the guide (drops it from the memory Set)', () => {
    breakLocalStorage();
    markOnboardingCompleted('guide-welcome-dialog', 'u-throw-4');
    expect(isOnboardingCompleted('guide-welcome-dialog', 'u-throw-4')).toBe(true);
    expect(() => clearOnboardingCompleted('guide-welcome-dialog', 'u-throw-4')).not.toThrow();
    expect(isOnboardingCompleted('guide-welcome-dialog', 'u-throw-4')).toBe(false);
  });

  it('a flag set while storage worked and cleared while it throws leaves no stale memory entry', () => {
    markOnboardingCompleted('guide-x', 'u-throw-5');
    breakLocalStorage();
    clearOnboardingCompleted('guide-x', 'u-throw-5');
    expect(isOnboardingCompleted('guide-x', 'u-throw-5')).toBe(false);
  });
});
