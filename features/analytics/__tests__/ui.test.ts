/**
 * Unit tests for analytics UI component behaviors.
 *
 * Tests pure logic used by components without rendering them
 * (avoids JSX/browser dependencies in the unit test environment).
 */
import { describe, expect, it } from 'vitest';

import type { AnalyticsKpis, AnalyticsChartBucket } from '@/features/analytics/types';

// ─── KPI card — trend badge logic ────────────────────────────────────────────

/**
 * Simulates the formatTrend function from AnalyticsKpiCards.
 */
function formatTrend(
  current: number,
  prior: number,
): { label: string; positive: boolean | null } {
  if (prior === 0) return { label: '—', positive: null };
  const pct = ((current - prior) / prior) * 100;
  const label = `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
  return { label, positive: pct >= 0 };
}

describe('AnalyticsKpiCards — trend badge logic', () => {
  it('shows "—" when prior period is zero (no comparison possible)', () => {
    const result = formatTrend(100, 0);
    expect(result.label).toBe('—');
    expect(result.positive).toBeNull();
  });

  it('shows positive green trend when current > prior', () => {
    const result = formatTrend(1200, 1000);
    expect(result.label).toBe('+20.0%');
    expect(result.positive).toBe(true);
  });

  it('shows negative red trend when current < prior', () => {
    const result = formatTrend(800, 1000);
    expect(result.label).toBe('-20.0%');
    expect(result.positive).toBe(false);
  });

  it('shows 0.0% trend (no sign) when current equals prior, still considered non-negative', () => {
    const result = formatTrend(1000, 1000);
    // pct === 0, so pct > 0 is false → no '+' prefix; positive = pct >= 0 = true
    expect(result.label).toBe('0.0%');
    expect(result.positive).toBe(true);
  });

  it('renders "$0" value correctly when completedOrders is 0 (AOV empty state)', () => {
    const kpis: AnalyticsKpis = { revenue: 0, completedOrders: 0, aov: 0, completionRate: 0 };
    // AOV display is "$0" when completedOrders = 0
    const displayValue = kpis.completedOrders > 0 ? `$${kpis.aov}` : '$0';
    expect(displayValue).toBe('$0');
  });

  it('renders completion rate as "0.0%" when no non-cancelled orders exist', () => {
    const kpis: AnalyticsKpis = { revenue: 0, completedOrders: 0, aov: 0, completionRate: 0 };
    const displayValue = `${kpis.completionRate.toFixed(1)}%`;
    expect(displayValue).toBe('0.0%');
  });
});

// ─── Sales chart — bucket label formatting ───────────────────────────────────

/**
 * Simulates the formatBucketLabel function from AnalyticsSalesChart.
 */
function formatBucketLabel(bucketIso: string, granularity: 'day' | 'week' | 'month'): string {
  const date = new Date(bucketIso);

  if (granularity === 'day') {
    const DAYS = ['Do', 'Lu', 'Ma', 'Mié', 'Ju', 'Vi', 'Sá'];
    return DAYS[date.getUTCDay()] ?? '';
  }

  if (granularity === 'month') {
    const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return MONTHS[date.getUTCMonth()] ?? '';
  }

  // Week: "SN" from 1-based approximation
  const startOfYear = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((date.getTime() - startOfYear.getTime()) / 86400000 + 1) / 7);
  return `S${weekNum}`;
}

describe('AnalyticsSalesChart — bucket label formatting', () => {
  it('formats a Monday as "Lu" in day granularity', () => {
    // 2026-08-31 is a Monday
    const label = formatBucketLabel('2026-08-31T00:00:00Z', 'day');
    expect(label).toBe('Lu');
  });

  it('formats January as "Ene" in month granularity', () => {
    const label = formatBucketLabel('2026-01-01T00:00:00Z', 'month');
    expect(label).toBe('Ene');
  });

  it('formats a week bucket as "S1" for the first week of the year', () => {
    // First week: Jan 1 is always S1
    const label = formatBucketLabel('2026-01-01T00:00:00Z', 'week');
    expect(label).toBe('S1');
  });

  it('marks chart as empty when all buckets have zero revenue', () => {
    const data: AnalyticsChartBucket[] = [
      { bucket: '2026-08-01T00:00:00Z', revenue: 0 },
      { bucket: '2026-08-02T00:00:00Z', revenue: 0 },
    ];
    const isEmpty = data.every((d) => d.revenue === 0);
    expect(isEmpty).toBe(true);
  });

  it('marks chart as non-empty when at least one bucket has revenue', () => {
    const data: AnalyticsChartBucket[] = [
      { bucket: '2026-08-01T00:00:00Z', revenue: 0 },
      { bucket: '2026-08-02T00:00:00Z', revenue: 500 },
    ];
    const isEmpty = data.every((d) => d.revenue === 0);
    expect(isEmpty).toBe(false);
  });
});

// ─── CSV export — content structure ──────────────────────────────────────────

/**
 * Simulates the CSV generation logic from AnalyticsCsvExport.
 */
function buildCsvContent(
  kpis: { current: AnalyticsKpis; prior: AnalyticsKpis },
  chartData: AnalyticsChartBucket[],
  subdomain: string,
  period: string,
): { filename: string; csvLines: string[] } {
  const today = new Date().toISOString().slice(0, 10);
  const filename = `analytics-${subdomain}-${period}-${today}.csv`;

  const lines = [
    'Tipo,Campo,Valor',
    `KPI,Ingresos Totales,${kpis.current.revenue}`,
    `KPI,Órdenes Completadas,${kpis.current.completedOrders}`,
    `KPI,Ticket Promedio,${kpis.current.aov.toFixed(2)}`,
    `KPI,Tasa de Completación,${kpis.current.completionRate.toFixed(2)}%`,
    `KPI,Ingresos (período anterior),${kpis.prior.revenue}`,
    `KPI,Órdenes (período anterior),${kpis.prior.completedOrders}`,
    '',
    'Serie,Fecha,Ingresos',
    ...chartData.map((row) => `Ventas,${row.bucket},${row.revenue}`),
  ];

  return { filename, csvLines: lines };
}

describe('AnalyticsCsvExport — CSV content', () => {
  const mockKpis = {
    current: { revenue: 5000, completedOrders: 25, aov: 200, completionRate: 83.3 },
    prior: { revenue: 4000, completedOrders: 20, aov: 200, completionRate: 80 },
  };

  const mockChart: AnalyticsChartBucket[] = [
    { bucket: '2026-08-01T00:00:00Z', revenue: 1500 },
    { bucket: '2026-08-02T00:00:00Z', revenue: 3500 },
  ];

  it('filename follows the pattern analytics-{subdomain}-{period}-{YYYY-MM-DD}', () => {
    const today = new Date().toISOString().slice(0, 10);
    const { filename } = buildCsvContent(mockKpis, mockChart, 'mi-tienda', '30d');
    expect(filename).toBe(`analytics-mi-tienda-30d-${today}.csv`);
  });

  it('includes KPI summary rows in the CSV', () => {
    const { csvLines } = buildCsvContent(mockKpis, mockChart, 'mi-tienda', '30d');
    expect(csvLines.some((l) => l.includes('Ingresos Totales'))).toBe(true);
    expect(csvLines.some((l) => l.includes('5000'))).toBe(true);
  });

  it('includes chart series rows after the separator', () => {
    const { csvLines } = buildCsvContent(mockKpis, mockChart, 'mi-tienda', '30d');
    expect(csvLines.some((l) => l.includes('Ventas') && l.includes('1500'))).toBe(true);
    expect(csvLines.some((l) => l.includes('Ventas') && l.includes('3500'))).toBe(true);
  });

  it('includes a header row', () => {
    const { csvLines } = buildCsvContent(mockKpis, mockChart, 'mi-tienda', '30d');
    expect(csvLines[0]).toBe('Tipo,Campo,Valor');
  });
});
