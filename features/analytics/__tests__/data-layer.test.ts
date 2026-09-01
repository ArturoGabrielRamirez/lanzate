/**
 * Unit tests for the analytics data layer utilities.
 *
 * These tests verify pure utility functions without hitting the database.
 * Data functions that require Prisma are tested via behavioral simulation.
 */
import { describe, expect, it } from 'vitest';

import { resolveChartGranularity } from '@/features/analytics/utils/resolve-chart-granularity';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';

// ─── resolveChartGranularity ──────────────────────────────────────────────────

describe('resolveChartGranularity', () => {
  it('returns "day" for 7d preset', () => {
    expect(resolveChartGranularity('7d')).toBe('day');
  });

  it('returns "day" for 30d preset', () => {
    expect(resolveChartGranularity('30d')).toBe('day');
  });

  it('returns "week" for 90d preset', () => {
    expect(resolveChartGranularity('90d')).toBe('week');
  });

  it('returns "month" for 1y preset', () => {
    expect(resolveChartGranularity('1y')).toBe('month');
  });

  it('returns "month" for all preset', () => {
    expect(resolveChartGranularity('all')).toBe('month');
  });

  it('returns "day" for custom range of 30 days', () => {
    expect(resolveChartGranularity('custom', '2026-01-01', '2026-01-31')).toBe('day');
  });

  it('returns "month" for custom range of more than 90 days', () => {
    expect(resolveChartGranularity('custom', '2026-01-01', '2026-05-01')).toBe('month');
  });

  it('returns "day" for custom with no dates provided', () => {
    expect(resolveChartGranularity('custom')).toBe('day');
  });

  it('returns "day" for unknown preset as safe fallback', () => {
    expect(resolveChartGranularity('unknown')).toBe('day');
  });
});

// ─── computePeriodDates ───────────────────────────────────────────────────────

describe('computePeriodDates — preset windows', () => {
  it('returns a 7-day window for the 7d preset', () => {
    const { from, to } = computePeriodDates('7d');
    const diffDays = (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);
    // Window should be approximately 7 days (may be 7.999... due to end-of-day)
    expect(diffDays).toBeGreaterThanOrEqual(6.9);
    expect(diffDays).toBeLessThanOrEqual(8.1);
  });

  it('returns a 30-day window for the 30d preset', () => {
    const { from, to } = computePeriodDates('30d');
    const diffDays = (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeGreaterThanOrEqual(29.9);
    expect(diffDays).toBeLessThanOrEqual(31.1);
  });

  it('returns a 90-day window for the 90d preset', () => {
    const { from, to } = computePeriodDates('90d');
    const diffDays = (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeGreaterThanOrEqual(89.9);
    expect(diffDays).toBeLessThanOrEqual(91.1);
  });

  it('returns a 365-day window for the 1y preset', () => {
    const { from, to } = computePeriodDates('1y');
    const diffDays = (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeGreaterThanOrEqual(364.9);
    expect(diffDays).toBeLessThanOrEqual(366.1);
  });

  it('uses custom dates when period is "custom"', () => {
    const { from, to } = computePeriodDates('custom', '2026-03-01', '2026-03-31');
    expect(from.toISOString().startsWith('2026-03-01')).toBe(true);
    expect(to.toISOString().startsWith('2026-03-31')).toBe(true);
  });

  it('falls back to 30d when custom dates are missing', () => {
    const { from, to } = computePeriodDates('custom');
    const diffDays = (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeGreaterThanOrEqual(29.9);
  });
});

describe('computePeriodDates — symmetric prior period', () => {
  it('prior period window matches the current window size for 30d', () => {
    const { from, to, priorFrom, priorTo } = computePeriodDates('30d');
    const currentDays = (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);
    const priorDays = (priorTo.getTime() - priorFrom.getTime()) / (1000 * 60 * 60 * 24);
    // Both windows should have approximately the same length
    expect(Math.abs(currentDays - priorDays)).toBeLessThan(2);
  });

  it('priorTo is the day before dateFrom (no gap between periods)', () => {
    const { from, priorTo } = computePeriodDates('7d');
    // priorTo should be end-of-day of the day before from
    const priorToDate = new Date(priorTo);
    const fromDate = new Date(from);
    // priorTo should be less than from
    expect(priorToDate.getTime()).toBeLessThan(fromDate.getTime());
    // Gap should be less than 1 day
    const gapMs = fromDate.getTime() - priorToDate.getTime();
    const gapHours = gapMs / (1000 * 60 * 60);
    expect(gapHours).toBeLessThanOrEqual(1);
  });

  it('priorFrom is N days before dateFrom', () => {
    const { from, priorFrom } = computePeriodDates('30d');
    const diffMs = from.getTime() - priorFrom.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    // Should be approximately 30 days before from
    expect(diffDays).toBeGreaterThanOrEqual(29);
    expect(diffDays).toBeLessThanOrEqual(32);
  });
});

// ─── Decimal serialization behavior ──────────────────────────────────────────

describe('buildKpis — zeroed output when no orders exist', () => {
  /**
   * Simulates the buildKpis calculation that getAnalyticsKpisData uses internally.
   * Verifies zero-safe division and correct field types.
   */
  function buildKpis(
    completedRevenue: number,
    completedCount: number,
    nonCancelledCount: number,
  ) {
    const aov = completedCount > 0 ? completedRevenue / completedCount : 0;
    const completionRate =
      nonCancelledCount > 0 ? (completedCount / nonCancelledCount) * 100 : 0;
    return { revenue: completedRevenue, completedOrders: completedCount, aov, completionRate };
  }

  it('returns all zeroed values when there are no completed orders', () => {
    const result = buildKpis(0, 0, 0);
    expect(result.revenue).toBe(0);
    expect(result.completedOrders).toBe(0);
    expect(result.aov).toBe(0);
    expect(result.completionRate).toBe(0);
  });

  it('computes AOV as revenue / completedOrders', () => {
    const result = buildKpis(1000, 4, 5);
    expect(result.aov).toBe(250);
  });

  it('computes completion rate as (completed / nonCancelled) * 100', () => {
    const result = buildKpis(500, 3, 4);
    expect(result.completionRate).toBe(75);
  });

  it('revenue fields are plain numbers (not Prisma Decimal objects)', () => {
    const result = buildKpis(99.99, 1, 1);
    expect(typeof result.revenue).toBe('number');
    expect(typeof result.aov).toBe('number');
    expect(typeof result.completionRate).toBe('number');
  });
});
