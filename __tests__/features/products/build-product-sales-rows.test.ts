/**
 * buildProductSalesRows
 *
 * The rows under the sales chart of the product side card: sales of this week and in total.
 */

import { describe, expect, it } from 'bun:test';

import { formatCurrency } from '@/features/global/utils/format-currency';
import type { ProductSalesStats } from '@/features/products/types/product-sales.types';
import { buildProductSalesRows } from '@/features/products/utils/build-product-sales-rows';

const t = (key: string) => key;

const stats = (overrides: Partial<ProductSalesStats> = {}): ProductSalesStats => ({
  days: [],
  totalRevenue: 48000,
  totalUnits: 12,
  revenueChangePct: null,
  lifetime: { units: 230, revenue: 920000 },
  ...overrides,
});

describe('buildProductSalesRows', () => {
  it('shows the units and the revenue of this week and in total, in that order', () => {
    const rows = buildProductSalesRows(stats(), t);
    expect(rows.map((r) => r.key)).toEqual(['weekUnits', 'weekRevenue', 'totalUnits', 'totalRevenue']);
    expect(rows.map((r) => r.value)).toEqual(['12 u.', formatCurrency(48000), '230 u.', formatCurrency(920000)]);
    expect(rows.some((r) => r.muted)).toBe(false);
  });

  it('greys what is 0 but still shows it', () => {
    const rows = buildProductSalesRows(stats({ totalUnits: 0, totalRevenue: 0, lifetime: { units: 0, revenue: 0 } }), t);
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.muted === true)).toBe(true);
  });

  it('returns no rows when there are no stats (no permission to see reports)', () => {
    expect(buildProductSalesRows(null, t)).toEqual([]);
  });
});
