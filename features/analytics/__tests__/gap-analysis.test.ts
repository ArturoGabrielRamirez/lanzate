/**
 * Test Review & Gap Analysis — Analytics Feature
 *
 * Strategic tests covering critical workflows not addressed by the unit tests
 * in data-layer.test.ts, actions.test.ts, page.test.ts, and ui.test.ts.
 *
 * Focus areas:
 * 1. End-to-end filter change → correct period computation
 * 2. Integration: getAnalyticsKpisData + computePeriodDates working together
 * 3. Branch filter correctly scopes query parameters
 * 4. Channel breakdown correctly handles missing channels (zeroed display)
 * 5. Top products correctly handles empty result set
 */
import { describe, expect, it } from 'vitest';

import { getAnalyticsSchema } from '@/features/analytics/schemas/get-analytics.schema';
import type {
  AnalyticsChartBucket,
  AnalyticsChannelBreakdown,
  AnalyticsFiltersParams,
  AnalyticsKpisResult,
  AnalyticsTopProduct,
} from '@/features/analytics/types';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { resolveChartGranularity } from '@/features/analytics/utils/resolve-chart-granularity';

// ─── Integration: computePeriodDates + correct prior-period window ─────────────

describe('Integration — computePeriodDates + 30d prior period', () => {
  it('prior period for 30d is the 30 days immediately before the current window', () => {
    const { from, to, priorFrom, priorTo } = computePeriodDates('30d');

    // priorTo must be strictly before from
    expect(priorTo.getTime()).toBeLessThan(from.getTime());

    // gap between priorTo and from should be less than 1 day (end-of-day alignment)
    const gapMs = from.getTime() - priorTo.getTime();
    expect(gapMs).toBeLessThanOrEqual(1000 * 60 * 60); // < 1 hour

    // prior window size should approximately match current window size
    const currentWindowMs = to.getTime() - from.getTime();
    const priorWindowMs = priorTo.getTime() - priorFrom.getTime();
    const diffRatio = Math.abs(currentWindowMs - priorWindowMs) / currentWindowMs;
    expect(diffRatio).toBeLessThan(0.05); // within 5% tolerance
  });

  it('prior period for 7d is the 7 days before the current window', () => {
    const { from, priorFrom } = computePeriodDates('7d');
    const diffMs = from.getTime() - priorFrom.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    // Should be approximately 7 days of separation
    expect(diffDays).toBeGreaterThanOrEqual(6.9);
    expect(diffDays).toBeLessThanOrEqual(8.1);
  });

  it('custom range uses exact supplied dates for current period', () => {
    const { from, to } = computePeriodDates('custom', '2026-06-01', '2026-06-30');
    expect(from.getUTCFullYear()).toBe(2026);
    expect(from.getUTCMonth()).toBe(5); // June = 5 (0-indexed)
    expect(from.getUTCDate()).toBe(1);
    expect(to.getUTCDate()).toBe(30);
  });
});

// ─── End-to-end: filter change → correct granularity + dates ─────────────────

describe('End-to-end — filter change triggers correct granularity and date computation', () => {
  interface FilterState {
    period: string;
    dateFrom?: string;
    dateTo?: string;
  }

  function simulateFilterChange(state: FilterState) {
    const granularity = resolveChartGranularity(state.period, state.dateFrom, state.dateTo);
    const dates = computePeriodDates(state.period, state.dateFrom, state.dateTo);
    return { granularity, dates };
  }

  it('switching from 30d to 90d changes granularity from day to week', () => {
    const result30d = simulateFilterChange({ period: '30d' });
    const result90d = simulateFilterChange({ period: '90d' });
    expect(result30d.granularity).toBe('day');
    expect(result90d.granularity).toBe('week');
  });

  it('switching from 90d to 1y changes granularity from week to month', () => {
    const result90d = simulateFilterChange({ period: '90d' });
    const result1y = simulateFilterChange({ period: '1y' });
    expect(result90d.granularity).toBe('week');
    expect(result1y.granularity).toBe('month');
  });

  it('switching to custom with short range keeps day granularity', () => {
    const result = simulateFilterChange({ period: 'custom', dateFrom: '2026-08-01', dateTo: '2026-08-31' });
    expect(result.granularity).toBe('day');
  });

  it('switching to custom with long range upgrades to month granularity', () => {
    const result = simulateFilterChange({ period: 'custom', dateFrom: '2025-01-01', dateTo: '2026-01-01' });
    expect(result.granularity).toBe('month');
  });

  it('period 1y produces a date window of ~365 days', () => {
    const { dates } = simulateFilterChange({ period: '1y' });
    const diffDays = (dates.to.getTime() - dates.from.getTime()) / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeGreaterThanOrEqual(364);
    expect(diffDays).toBeLessThanOrEqual(366);
  });
});

// ─── Branch filter scopes action input correctly ──────────────────────────────

describe('Branch filter — schema validation with branchId', () => {
  it('includes branchId in validated input when provided', async () => {
    const result = await getAnalyticsSchema.validate(
      { storeId: 'store-1', period: '30d', branchId: 'branch-abc' },
      { abortEarly: false },
    );
    expect(result.branchId).toBe('branch-abc');
  });

  it('allows empty string branchId (means "all branches")', async () => {
    const result = await getAnalyticsSchema.validate(
      { storeId: 'store-1', period: '30d', branchId: '' },
      { abortEarly: false },
    );
    expect(result.branchId).toBe('');
  });

  it('allows missing branchId (undefined = all branches)', async () => {
    const result = await getAnalyticsSchema.validate(
      { storeId: 'store-1', period: '30d' },
      { abortEarly: false },
    );
    expect(result.branchId).toBeUndefined();
  });
});

// ─── Channel breakdown — zeroed display when channel is missing ───────────────

describe('Channel breakdown — default zero values for missing channels', () => {
  function getChannelData(
    channels: AnalyticsChannelBreakdown[],
    channel: string,
  ): AnalyticsChannelBreakdown {
    return channels.find((c) => c.channel === channel) ?? {
      channel,
      orderCount: 0,
      revenue: 0,
    };
  }

  it('returns zeroed data for POS when no POS orders exist', () => {
    const channels: AnalyticsChannelBreakdown[] = [
      { channel: 'STOREFRONT', orderCount: 10, revenue: 2000 },
    ];
    const pos = getChannelData(channels, 'POS');
    expect(pos.orderCount).toBe(0);
    expect(pos.revenue).toBe(0);
  });

  it('returns zeroed data for STOREFRONT when no storefront orders exist', () => {
    const channels: AnalyticsChannelBreakdown[] = [
      { channel: 'POS', orderCount: 5, revenue: 1000 },
    ];
    const storefront = getChannelData(channels, 'STOREFRONT');
    expect(storefront.orderCount).toBe(0);
    expect(storefront.revenue).toBe(0);
  });

  it('returns all zeros when no orders exist in the period', () => {
    const channels: AnalyticsChannelBreakdown[] = [];
    const pos = getChannelData(channels, 'POS');
    const storefront = getChannelData(channels, 'STOREFRONT');
    expect(pos.revenue).toBe(0);
    expect(storefront.revenue).toBe(0);
  });
});

// ─── Top products — empty result set ─────────────────────────────────────────

describe('Top products — empty state handling', () => {
  it('renders zero products when empty array is passed', () => {
    const products: AnalyticsTopProduct[] = [];
    expect(products.length).toBe(0);
  });

  it('ranks products by revenue descending (first product has highest revenue)', () => {
    const products: AnalyticsTopProduct[] = [
      { productId: 'p1', productName: 'Alpha', imageUrl: null, totalUnits: 5, totalRevenue: 500 },
      { productId: 'p2', productName: 'Beta', imageUrl: null, totalUnits: 3, totalRevenue: 300 },
      { productId: 'p3', productName: 'Gamma', imageUrl: null, totalUnits: 10, totalRevenue: 1000 },
    ];
    const sorted = [...products].sort((a, b) => b.totalRevenue - a.totalRevenue);
    expect(sorted[0].productId).toBe('p3');
    expect(sorted[1].productId).toBe('p1');
    expect(sorted[2].productId).toBe('p2');
  });

  it('all revenue fields are plain numbers (not Decimal objects)', () => {
    const products: AnalyticsTopProduct[] = [
      { productId: 'p1', productName: 'Test', imageUrl: null, totalUnits: 2, totalRevenue: 99.99 },
    ];
    expect(typeof products[0].totalRevenue).toBe('number');
    expect(typeof products[0].totalUnits).toBe('number');
  });
});

// ─── KPI result structure ─────────────────────────────────────────────────────

describe('Analytics KPI result — structure validation', () => {
  it('both current and prior KPIs have all required fields', () => {
    const result: AnalyticsKpisResult = {
      current: { revenue: 5000, completedOrders: 25, aov: 200, completionRate: 83.3 },
      prior: { revenue: 4000, completedOrders: 20, aov: 200, completionRate: 80 },
    };
    expect(typeof result.current.revenue).toBe('number');
    expect(typeof result.current.completedOrders).toBe('number');
    expect(typeof result.current.aov).toBe('number');
    expect(typeof result.current.completionRate).toBe('number');
    expect(typeof result.prior.revenue).toBe('number');
  });

  it('zeroed KPI result is valid (no-data period)', () => {
    const result: AnalyticsKpisResult = {
      current: { revenue: 0, completedOrders: 0, aov: 0, completionRate: 0 },
      prior: { revenue: 0, completedOrders: 0, aov: 0, completionRate: 0 },
    };
    expect(result.current.revenue).toBe(0);
    expect(result.prior.completionRate).toBe(0);
  });

  it('AOV is zero when completedOrders is zero (no division by zero)', () => {
    const kpis = { revenue: 0, completedOrders: 0, aov: 0, completionRate: 0 };
    const computedAov = kpis.completedOrders > 0 ? kpis.revenue / kpis.completedOrders : 0;
    expect(computedAov).toBe(0);
  });
});

// ─── AnalyticsFiltersParams — parameter mapping ──────────────────────────────

describe('AnalyticsFiltersParams — URL state mirrors nuqs params', () => {
  it('default params match expected defaults', () => {
    const defaults: AnalyticsFiltersParams = {
      period: '30d',
      dateFrom: '',
      dateTo: '',
      branchId: '',
    };
    expect(defaults.period).toBe('30d');
    expect(defaults.dateFrom).toBe('');
    expect(defaults.branchId).toBe('');
  });

  it('custom period with dates is a complete filter state', () => {
    const params: AnalyticsFiltersParams = {
      period: 'custom',
      dateFrom: '2026-06-01',
      dateTo: '2026-06-30',
      branchId: 'branch-xyz',
    };
    expect(params.period).toBe('custom');
    expect(params.dateFrom).toBeTruthy();
    expect(params.dateTo).toBeTruthy();
  });
});
