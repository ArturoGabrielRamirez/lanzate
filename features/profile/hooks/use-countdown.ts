/**
 * useCountdown Hook
 *
 * Drives a second-precision countdown toward a target date using
 * requestAnimationFrame for timing accuracy. State is only updated when
 * days / hours / minutes / seconds actually change (optimised diffing).
 *
 * Returns:
 *  - timeLeft   — broken-down remaining time
 *  - isExpired  — true when targetDate is in the past
 *  - urgencyLevel — colour-coding tier based on time remaining
 *
 * Urgency thresholds:
 *  normal   > 14 days
 *  warning  7–14 days
 *  orange   1–7 days
 *  critical < 1 day
 *  alarm    < 60 minutes
 *
 * Ported from backup/features/account/hooks/use-countdown.ts.
 * The canCancelUntil / ActionTimeLeft concept was dropped (not needed here).
 */

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { CountdownTimeLeft, DeletionUrgencyLevel } from '@/features/profile/types/deletion.types';

// ── Pure helpers ──────────────────────────────────────────────────────────────

/**
 * Breaks down the millisecond difference into days / hours / minutes / seconds.
 * Returns all zeros when the target is in the past.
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
 * Maps time remaining to a DeletionUrgencyLevel.
 *
 * @param days     — days remaining (integer)
 * @param minutes  — total minutes remaining (integer)
 */
function computeUrgencyLevel(days: number, minutes: number): DeletionUrgencyLevel {
  if (minutes < 60) return 'alarm';
  if (days < 1) return 'critical';
  if (days < 7) return 'orange';
  if (days <= 14) return 'warning';
  return 'normal';
}

// ── Hook ──────────────────────────────────────────────────────────────────────

interface UseCountdownReturn {
  timeLeft: CountdownTimeLeft;
  isExpired: boolean;
  urgencyLevel: DeletionUrgencyLevel;
}

/**
 * Tracks countdown to `targetDate` with second-level precision.
 *
 * @param targetDate — the UTC date when the account will be deleted
 */
export function useCountdown(targetDate: Date): UseCountdownReturn {
  const [timeLeft, setTimeLeft] = useState<CountdownTimeLeft>(() => {
    const { days, hours, minutes, seconds } = calcTimeLeft(targetDate);
    return { days, hours, minutes, seconds };
  });

  const [difference, setDifference] = useState(() => calcTimeLeft(targetDate).difference);

  // Track the last rendered second so we only call setState once per second
  const lastSecondRef = useRef<number>(Math.floor(Date.now() / 1000));
  // Keep latest targetDate available in the RAF loop without re-registering effects
  const targetRef = useRef<Date>(targetDate);
  targetRef.current = targetDate;

  const updateState = useCallback(() => {
    const computed = calcTimeLeft(targetRef.current);

    setTimeLeft((prev) => {
      if (
        prev.days === computed.days &&
        prev.hours === computed.hours &&
        prev.minutes === computed.minutes &&
        prev.seconds === computed.seconds
      ) {
        return prev;
      }
      return { days: computed.days, hours: computed.hours, minutes: computed.minutes, seconds: computed.seconds };
    });

    setDifference(computed.difference);
  }, []);

  useEffect(() => {
    // Run immediately so the initial render has the correct values
    updateState();

    let animationFrameId: number;

    const tick = () => {
      const currentSecond = Math.floor(Date.now() / 1000);

      // Only update state when the second boundary is crossed
      if (currentSecond !== lastSecondRef.current) {
        lastSecondRef.current = currentSecond;
        updateState();
      }

      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [updateState]);

  const totalMinutesRemaining = timeLeft.days * 24 * 60 + timeLeft.hours * 60 + timeLeft.minutes;
  const urgencyLevel = difference <= 0
    ? 'alarm'
    : computeUrgencyLevel(timeLeft.days, totalMinutesRemaining);

  return {
    timeLeft,
    isExpired: difference <= 0,
    urgencyLevel,
  };
}
