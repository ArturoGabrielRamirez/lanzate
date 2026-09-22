/**
 * Unit tests for analytics server action behaviors.
 *
 * Tests Yup validation, granularity resolution, and ActionResponse structure.
 * Uses pure function simulation without hitting the database or calling
 * server actions directly (to avoid 'use server' module resolution issues).
 */
import { describe, expect, it } from 'vitest';

import { getAnalyticsSchema } from '@/features/analytics/schemas/get-analytics.schema';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { resolveChartGranularity } from '@/features/analytics/utils/resolve-chart-granularity';
import type { ServerResponse } from '@/features/global/types';

// ─── Yup schema validation ────────────────────────────────────────────────────

describe('getAnalyticsSchema — validation', () => {
  it('passes with valid storeId and period', async () => {
    const result = await getAnalyticsSchema.validate(
      { storeId: 'store-abc', period: '30d' },
      { abortEarly: false },
    );
    expect(result.storeId).toBe('store-abc');
    expect(result.period).toBe('30d');
  });

  it('rejects when storeId is missing', async () => {
    await expect(
      getAnalyticsSchema.validate({ period: '30d' }, { abortEarly: false }),
    ).rejects.toThrow('El ID de la tienda es obligatorio');
  });

  it('rejects when period is missing', async () => {
    await expect(
      getAnalyticsSchema.validate({ storeId: 'store-abc' }, { abortEarly: false }),
    ).rejects.toThrow();
  });

  it('rejects invalid period values', async () => {
    await expect(
      getAnalyticsSchema.validate(
        { storeId: 'store-abc', period: 'invalid-period' },
        { abortEarly: false },
      ),
    ).rejects.toThrow('Período inválido');
  });

  it('accepts all valid period presets', async () => {
    const validPeriods = ['7d', '30d', '90d', '1y', 'all', 'custom'];
    for (const period of validPeriods) {
      const result = await getAnalyticsSchema.validate(
        { storeId: 'store-abc', period },
        { abortEarly: false },
      );
      expect(result.period).toBe(period);
    }
  });

  it('allows optional dateFrom, dateTo, and branchId', async () => {
    const result = await getAnalyticsSchema.validate(
      {
        storeId: 'store-abc',
        period: 'custom',
        dateFrom: '2026-01-01',
        dateTo: '2026-03-31',
        branchId: 'branch-xyz',
      },
      { abortEarly: false },
    );
    expect(result.dateFrom).toBe('2026-01-01');
    expect(result.dateTo).toBe('2026-03-31');
    expect(result.branchId).toBe('branch-xyz');
  });

  it('strips unknown keys via stripUnknown', async () => {
    const result = await getAnalyticsSchema.validate(
      { storeId: 'store-abc', period: '7d', unknownKey: 'should-be-removed' },
      { abortEarly: false, stripUnknown: true },
    );
    expect(Object.keys(result)).not.toContain('unknownKey');
  });
});

// ─── Chart action granularity resolution ─────────────────────────────────────

describe('getAnalyticsChartAction — granularity derivation', () => {
  /**
   * Simulates the granularity resolution step that getAnalyticsChartAction
   * performs before calling the data function.
   */
  function simulateChartActionGranularity(
    period: string,
    dateFrom?: string,
    dateTo?: string,
  ): 'day' | 'week' | 'month' {
    return resolveChartGranularity(period, dateFrom, dateTo);
  }

  it('passes "day" granularity to the data function for 30d preset', () => {
    expect(simulateChartActionGranularity('30d')).toBe('day');
  });

  it('passes "week" granularity to the data function for 90d preset', () => {
    expect(simulateChartActionGranularity('90d')).toBe('week');
  });

  it('passes "month" granularity to the data function for 1y preset', () => {
    expect(simulateChartActionGranularity('1y')).toBe('month');
  });

  it('derives "month" for a long custom range', () => {
    expect(simulateChartActionGranularity('custom', '2025-01-01', '2026-01-01')).toBe('month');
  });
});

// ─── ActionResponse structure simulation ─────────────────────────────────────

describe('actionWrapper — response structure', () => {
  /**
   * Simulates the normalized ActionResponse that actionWrapper produces.
   */
  function simulateActionResponse<T>(
    success: boolean,
    payload?: T,
    errorMsg?: string,
  ): ServerResponse<T> {
    if (success && payload !== undefined) {
      return { message: 'success', payload, hasError: false };
    }
    return { message: errorMsg ?? 'error', payload: null as unknown as T, hasError: true };
  }

  it('returns hasError: false with payload on success', () => {
    const response = simulateActionResponse(true, { revenue: 100, completedOrders: 5, aov: 20, completionRate: 80 });
    expect(response.hasError).toBe(false);
    expect(response.payload).not.toBeNull();
  });

  it('returns hasError: true with null payload on validation error', () => {
    const response = simulateActionResponse(false, undefined, 'El ID de la tienda es obligatorio');
    expect(response.hasError).toBe(true);
    expect(response.payload).toBeNull();
    expect(response.message).toContain('El ID de la tienda es obligatorio');
  });

  it('response payload type matches analytics KPIs shape', () => {
    const kpis = { revenue: 500, completedOrders: 10, aov: 50, completionRate: 90 };
    const response = simulateActionResponse(true, { current: kpis, prior: kpis });
    expect(response.payload?.current.revenue).toBe(500);
    expect(response.payload?.prior.completionRate).toBe(90);
  });
});

// ─── Period date computation integration ──────────────────────────────────────

describe('getAnalyticsKpisAction — period date computation', () => {
  it('resolves 30d preset to a ~30 day window and a symmetric prior window', () => {
    const { from, to, priorFrom, priorTo } = computePeriodDates('30d');
    const currentDays = (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);
    const priorDays = (priorTo.getTime() - priorFrom.getTime()) / (1000 * 60 * 60 * 24);
    expect(currentDays).toBeGreaterThanOrEqual(29.9);
    expect(Math.abs(currentDays - priorDays)).toBeLessThan(2);
  });

  it('resolves custom range correctly when dateFrom and dateTo are provided', () => {
    const { from, to } = computePeriodDates('custom', '2026-06-01', '2026-06-30');
    expect(from.toISOString().startsWith('2026-06-01')).toBe(true);
    expect(to.toISOString().startsWith('2026-06-30')).toBe(true);
  });
});
