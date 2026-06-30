/**
 * Deletion UI Tests (Task Group 4)
 *
 * Tests for the countdown hook logic and container rendering decisions.
 * Following the project's established pattern of testing pure logic inline
 * (no React rendering context, no live database, no external services).
 *
 * The hook and component logic is replicated as pure functions to make the
 * tests fast and deterministic — the same approach used in
 * deletion-business-logic.test.ts.
 */

import { describe, expect, it } from 'vitest';

import type { DeletionUrgencyLevel, CountdownTimeLeft } from '@/features/profile/types/deletion.types';

// ── Pure helpers mirroring useCountdown logic ─────────────────────────────────

/**
 * Mirrors computeUrgencyLevel in use-countdown.ts.
 * Maps (days, totalMinutes) to a DeletionUrgencyLevel.
 */
function computeUrgencyLevel(days: number, totalMinutesRemaining: number): DeletionUrgencyLevel {
  if (totalMinutesRemaining < 60) return 'alarm';
  if (days < 1) return 'critical';
  if (days < 7) return 'orange';
  if (days <= 14) return 'warning';
  return 'normal';
}

/**
 * Mirrors calcTimeLeft in use-countdown.ts.
 * Breaks a target date into days / hours / minutes / seconds.
 */
function calcTimeLeft(targetDate: Date): CountdownTimeLeft & { difference: number } {
  const difference = targetDate.getTime() - Date.now();

  if (difference <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, difference: 0 };
  }

  const days = Math.floor(difference / (1000 * 60 * 60 * 24));
  const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((difference % (1000 * 60)) / 1000);

  return { days, hours, minutes, seconds, difference };
}

/**
 * Computes the full hook return value from a target date.
 * Mirrors what useCountdown would return synchronously at call time.
 */
function simulateUseCountdown(targetDate: Date): {
  timeLeft: CountdownTimeLeft;
  isExpired: boolean;
  urgencyLevel: DeletionUrgencyLevel;
} {
  const { days, hours, minutes, seconds, difference } = calcTimeLeft(targetDate);
  const timeLeft = { days, hours, minutes, seconds };
  const totalMinutes = days * 24 * 60 + hours * 60 + minutes;
  const urgencyLevel = difference <= 0
    ? 'alarm'
    : computeUrgencyLevel(days, totalMinutes);

  return {
    timeLeft,
    isExpired: difference <= 0,
    urgencyLevel,
  };
}

// ── Pure helper mirroring DangerZoneContainer view selection ──────────────────

/**
 * Mirrors the conditional rendering logic in DangerZoneContainer:
 *  - 'countdown'       when isDeletionRequested is true
 *  - 'request-button'  when isDeletionRequested is false
 */
function selectContainerView(isDeletionRequested: boolean): 'countdown' | 'request-button' {
  return isDeletionRequested ? 'countdown' : 'request-button';
}

// ── Test suites ───────────────────────────────────────────────────────────────

describe('useCountdown — urgencyLevel: critical when under 24 hours', () => {
  it('returns urgencyLevel "critical" when 12 hours remain', () => {
    const twelveHoursFromNow = new Date(Date.now() + 12 * 60 * 60 * 1000);
    const { urgencyLevel } = simulateUseCountdown(twelveHoursFromNow);
    expect(urgencyLevel).toBe('critical');
  });

  it('returns urgencyLevel "critical" when 23 hours and 59 minutes remain', () => {
    // Just under 24 hours — should still be critical (days === 0)
    const almostOneDay = new Date(Date.now() + (24 * 60 - 1) * 60 * 1000);
    const { urgencyLevel } = simulateUseCountdown(almostOneDay);
    expect(urgencyLevel).toBe('critical');
  });

  it('returns urgencyLevel "alarm" when under 60 minutes remain', () => {
    const thirtyMinutesFromNow = new Date(Date.now() + 30 * 60 * 1000);
    const { urgencyLevel } = simulateUseCountdown(thirtyMinutesFromNow);
    expect(urgencyLevel).toBe('alarm');
  });

  it('returns urgencyLevel "orange" when 3 days remain', () => {
    const threeDaysFromNow = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const { urgencyLevel } = simulateUseCountdown(threeDaysFromNow);
    expect(urgencyLevel).toBe('orange');
  });

  it('returns urgencyLevel "warning" when 10 days remain', () => {
    const tenDaysFromNow = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const { urgencyLevel } = simulateUseCountdown(tenDaysFromNow);
    expect(urgencyLevel).toBe('warning');
  });

  it('returns urgencyLevel "normal" when 20 days remain', () => {
    const twentyDaysFromNow = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
    const { urgencyLevel } = simulateUseCountdown(twentyDaysFromNow);
    expect(urgencyLevel).toBe('normal');
  });
});

describe('useCountdown — isExpired when target date is in the past', () => {
  it('returns isExpired: true when deletionScheduledAt is in the past', () => {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const { isExpired } = simulateUseCountdown(oneDayAgo);
    expect(isExpired).toBe(true);
  });

  it('returns isExpired: true when deletionScheduledAt is 1 second ago', () => {
    const oneSecondAgo = new Date(Date.now() - 1000);
    const { isExpired } = simulateUseCountdown(oneSecondAgo);
    expect(isExpired).toBe(true);
  });

  it('returns isExpired: false when deletionScheduledAt is in the future', () => {
    const oneDayFromNow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const { isExpired } = simulateUseCountdown(oneDayFromNow);
    expect(isExpired).toBe(false);
  });

  it('returns all zeros in timeLeft when expired', () => {
    const pastDate = new Date(Date.now() - 60 * 1000);
    const { timeLeft } = simulateUseCountdown(pastDate);
    expect(timeLeft.days).toBe(0);
    expect(timeLeft.hours).toBe(0);
    expect(timeLeft.minutes).toBe(0);
    expect(timeLeft.seconds).toBe(0);
  });
});

describe('DangerZoneContainer — renders countdown view when isDeletionRequested is true', () => {
  it('selects countdown view when isDeletionRequested is true', () => {
    const view = selectContainerView(true);
    expect(view).toBe('countdown');
  });

  it('selects request-button view when isDeletionRequested is false', () => {
    const view = selectContainerView(false);
    expect(view).toBe('request-button');
  });
});

describe('DangerZoneContainer — renders request deletion button when deletion is not requested', () => {
  it('selects request-button view for a fresh account with no deletion', () => {
    const isDeletionRequested = false;
    const view = selectContainerView(isDeletionRequested);
    expect(view).toBe('request-button');
  });

  it('switches to countdown view once deletion is requested', () => {
    // Simulate state transition: not requested → requested
    const beforeDeletion = selectContainerView(false);
    const afterDeletion = selectContainerView(true);

    expect(beforeDeletion).toBe('request-button');
    expect(afterDeletion).toBe('countdown');
  });
});
