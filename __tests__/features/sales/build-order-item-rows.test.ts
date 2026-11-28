/**
 * buildOrderItemRows
 *
 * The "Products" section of the order details card: one row per line of the order, with the
 * product (and its variant) on the left and the quantity and the line total on the right.
 */

import { describe, expect, it } from 'bun:test';

import { formatCurrency } from '@/features/global/utils/format-currency';
import type { Order } from '@/features/sales/types/order-detail.types';
import { buildOrderItemRows } from '@/features/sales/utils/build-order-item-rows';

type Items = Order['items'];

const item = (overrides: Record<string, unknown>) =>
  ({
    id: 'i1',
    productNameSnapshot: 'Remera básica',
    variantNameSnapshot: 'Rojo / M',
    quantity: 2,
    lineTotal: 3000,
    ...overrides,
  }) as unknown as Items[number];

describe('buildOrderItemRows', () => {
  it('shows the product with its variant, the quantity and the line total', () => {
    const [row] = buildOrderItemRows([item({})], 'ARS');
    expect(row.key).toBe('i1');
    expect(row.label).toBe('Remera básica · Rojo / M');
    expect(row.value).toBe(`x2 · ${formatCurrency(3000, 'es-AR', 'ARS')}`);
  });

  it('shows only the product name when the line has no variant name (a simple product)', () => {
    const [row] = buildOrderItemRows([item({ variantNameSnapshot: null })], 'ARS');
    expect(row.label).toBe('Remera básica');
  });

  it('keeps the order of the lines, one row each', () => {
    const rows = buildOrderItemRows([item({ id: 'a' }), item({ id: 'b', productNameSnapshot: 'Taza' })], 'ARS');
    expect(rows.map((r) => r.key)).toEqual(['a', 'b']);
  });

  it('uses the currency of the order', () => {
    const [row] = buildOrderItemRows([item({})], 'USD');
    expect(row.value).toContain('US$');
  });

  it('returns no rows for an order without lines', () => {
    expect(buildOrderItemRows([], 'ARS')).toEqual([]);
  });
});
