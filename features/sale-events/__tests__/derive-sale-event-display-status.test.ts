/**
 * Unit tests for deriveSaleEventDisplayStatus utility.
 *
 * Tests all 5 possible display status derivations based on
 * stored status, startAt, and endAt values.
 */

import { describe, expect, it } from 'vitest';

import { endOfDayInTimeZone, formatDateInTimeZone } from '@/features/global/utils/time-zone';
import { SaleEventStatus } from '@/features/sale-events/types';
import { deriveSaleEventDisplayStatus } from '@/features/sale-events/utils/derive-sale-event-display-status';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

const past = daysFromNow(-2);
const future = daysFromNow(2);

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('deriveSaleEventDisplayStatus', () => {
  it('1 — ACTIVE event with startAt in the future → SCHEDULED', () => {
    const result = deriveSaleEventDisplayStatus({
      status: SaleEventStatus.ACTIVE,
      startAt: future,
      endAt: daysFromNow(5),
    });
    expect(result).toBe('SCHEDULED');
  });

  it('2 — ACTIVE event with startAt in the past and no endAt → RUNNING', () => {
    const result = deriveSaleEventDisplayStatus({
      status: SaleEventStatus.ACTIVE,
      startAt: past,
      endAt: null,
    });
    expect(result).toBe('RUNNING');
  });

  it('3 — ACTIVE event with startAt in the past and endAt in the past → EXPIRED', () => {
    const result = deriveSaleEventDisplayStatus({
      status: SaleEventStatus.ACTIVE,
      startAt: daysFromNow(-5),
      endAt: daysFromNow(-1),
    });
    expect(result).toBe('EXPIRED');
  });

  it('4 — PAUSED event (any dates) → PAUSED', () => {
    const result = deriveSaleEventDisplayStatus({
      status: SaleEventStatus.PAUSED,
      startAt: past,
      endAt: future,
    });
    expect(result).toBe('PAUSED');
  });

  it('5 — ARCHIVED event (any dates) → ARCHIVED', () => {
    const result = deriveSaleEventDisplayStatus({
      status: SaleEventStatus.ARCHIVED,
      startAt: past,
      endAt: null,
    });
    expect(result).toBe('ARCHIVED');
  });

  it('6 — ending "today" (D6): stays RUNNING through Argentina\'s end of day, not UTC midnight', () => {
    const today = formatDateInTimeZone(new Date());
    const result = deriveSaleEventDisplayStatus({
      status: SaleEventStatus.ACTIVE,
      startAt: daysFromNow(-5),
      endAt: endOfDayInTimeZone(today), // 23:59:59.999 Argentina, today
    });
    expect(result).toBe('RUNNING');
  });
});
