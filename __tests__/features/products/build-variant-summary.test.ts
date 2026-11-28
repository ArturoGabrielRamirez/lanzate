/**
 * buildVariantSummary
 *
 * Props of the DetailSummaryCard of the variant detail page: title made of the attribute values
 * (or the product name), stock state, optional cost with margin, and the facts per branch.
 */

import { describe, expect, it } from 'bun:test';

import type { DetailMetaItem } from '@/features/global/types/detail-summary-card.types';
import {
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
  VARIANT_SUMMARY_MESSAGES,
} from '@/features/products/constants';
import type { AdminVariantDetail } from '@/features/products/types/product-detail.types';
import { buildVariantSummary } from '@/features/products/utils/build-variant-summary';

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

const inv = (branchId: string, quantity: number) => ({
  branchId,
  branchName: branchId,
  quantity,
  lowStockThreshold: 5,
  isMain: false,
});

function makeVariant(overrides: Partial<Record<string, unknown>> = {}): AdminVariantDetail {
  return {
    id: 'v1',
    sku: 'REM-ROJ-M',
    price: 12000,
    cost: 7800,
    totalStock: 38,
    isStockTracked: true,
    inventory: [inv('a', 20), inv('b', 18)],
    attributeValues: [
      { attribute: { name: 'Color', type: 'TEXT' }, value: 'Rojo' },
      { attribute: { name: 'Talle', type: 'TEXT' }, value: 'M' },
    ],
    product: { name: 'Remera básica', status: 'ACTIVE' },
    ...overrides,
  } as unknown as AdminVariantDetail;
}

const attrs = (...values: string[]) =>
  values.map((value) => ({ attribute: { name: 'x', type: 'TEXT' }, value }));

const visibleValues = (meta: unknown[] | undefined) =>
  (meta ?? [])
    .filter((m): m is DetailMetaItem => Boolean(m) && !(m as DetailMetaItem).hidden)
    .map((m) => m.value);

describe('buildVariantSummary: title', () => {
  it('with two attributes the title is the product and the accent the values', () => {
    const summary = buildVariantSummary(makeVariant(), t);
    expect(summary.title).toBe('Remera básica');
    expect(summary.titleAccent).toBe('Rojo / M');
    expect(summary.subtitle).toBeUndefined();
  });

  it('with three attributes the title is only the values and the product moves to the subtitle', () => {
    const summary = buildVariantSummary(makeVariant({ attributeValues: attrs('Rojo', 'M', 'Algodón') }), t);
    expect(summary.title).toBe('Rojo / M / Algodón');
    expect(summary.titleAccent).toBeUndefined();
    expect(summary.subtitle).toBe('Remera básica');
  });

  it('with no attributes (a simple product) the title is the product, with no accent or subtitle', () => {
    const summary = buildVariantSummary(makeVariant({ attributeValues: [] }), t);
    expect(summary.title).toBe('Remera básica');
    expect(summary.titleAccent).toBeUndefined();
    expect(summary.subtitle).toBeUndefined();
  });

  it('with six attributes the title lists them all', () => {
    const summary = buildVariantSummary(makeVariant({ attributeValues: attrs('a', 'b', 'c', 'd', 'e', 'f') }), t);
    expect(summary.title).toBe('a / b / c / d / e / f');
  });

  it('shows the SKU in the strip', () => {
    const summary = buildVariantSummary(makeVariant(), t);
    expect(summary.tag).toBe(VARIANT_SUMMARY_MESSAGES.TAG);
    expect(JSON.stringify(summary.rev)).toContain('REM-ROJ-M');
  });
});

describe('buildVariantSummary: badges', () => {
  it('shows only the product status when the stock is fine', () => {
    expect(buildVariantSummary(makeVariant({ inventory: [inv('a', 20), inv('b', 18)] }), t).badges).toEqual([
      { label: PRODUCT_STATUS_MESSAGES.ACTIVE, variant: 'success' },
    ]);
  });

  it('adds out of stock when the total is 0', () => {
    const badges = buildVariantSummary(makeVariant({ totalStock: 0, inventory: [inv('a', 0)] }), t).badges;
    expect(badges?.at(-1)).toEqual({ label: INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK, variant: 'danger' });
  });

  it('adds low stock when a branch is low', () => {
    const badges = buildVariantSummary(makeVariant({ inventory: [inv('a', 3), inv('b', 40)] }), t).badges;
    expect(badges?.at(-1)).toEqual({ label: INVENTORY_STATUS_MESSAGES.LOW_STOCK, variant: 'warning' });
  });

  it('an unlimited variant has no stock badge', () => {
    const badges = buildVariantSummary(makeVariant({ isStockTracked: false, totalStock: 0, inventory: [inv('a', 0)] }), t).badges;
    expect(badges).toHaveLength(1);
  });
});

describe('buildVariantSummary: meta', () => {
  it('counts the branches, the low ones and the ones out of stock (only when they exist)', () => {
    const values = visibleValues(
      buildVariantSummary(makeVariant({ inventory: [inv('a', 3), inv('b', 40), inv('c', 0)] }), t).meta,
    );
    expect(values).toEqual([
      `${VARIANT_SUMMARY_MESSAGES.BRANCHES}:{"count":3}`,
      `${VARIANT_SUMMARY_MESSAGES.LOW_BRANCHES}:{"count":1}`,
      `${VARIANT_SUMMARY_MESSAGES.OUT_BRANCHES}:{"count":1}`,
    ]);
  });

  it('leaves out low and out of stock when there are none', () => {
    expect(visibleValues(buildVariantSummary(makeVariant(), t).meta)).toEqual([
      `${VARIANT_SUMMARY_MESSAGES.BRANCHES}:{"count":2}`,
    ]);
  });

  it('an unlimited variant counts no low or out of stock branches', () => {
    const values = visibleValues(
      buildVariantSummary(makeVariant({ isStockTracked: false, inventory: [inv('a', 0), inv('b', 3)] }), t).meta,
    );
    expect(values).toEqual([`${VARIANT_SUMMARY_MESSAGES.BRANCHES}:{"count":2}`]);
  });
});

describe('buildVariantSummary: figures', () => {
  it('shows price, cost with its margin and the total stock', () => {
    const figures = buildVariantSummary(makeVariant(), t).figures ?? [];
    expect(figures.map((f) => f.label)).toEqual([
      VARIANT_DETAIL_MESSAGES.PRICE_LABEL,
      VARIANT_DETAIL_MESSAGES.COST_LABEL,
      VARIANT_SUMMARY_MESSAGES.TOTAL_STOCK,
    ]);
    expect(figures[1].caption).toBe(`${VARIANT_SUMMARY_MESSAGES.MARGIN}:{"percent":35}`);
    expect(figures[2].value).toBe('38');
    expect(figures[2].suffix).toBe('u.');
  });

  it('leaves out the cost when the variant has none', () => {
    const labels = (buildVariantSummary(makeVariant({ cost: null }), t).figures ?? []).map((f) => f.label);
    expect(labels).toEqual([VARIANT_DETAIL_MESSAGES.PRICE_LABEL, VARIANT_SUMMARY_MESSAGES.TOTAL_STOCK]);
  });

  it('a price of 0 shows the cost without a margin (no division by zero)', () => {
    const cost = (buildVariantSummary(makeVariant({ price: 0, cost: 500 }), t).figures ?? [])[1];
    expect(cost.caption).toBeUndefined();
  });

  it('a cost above the price shows a negative margin', () => {
    const cost = (buildVariantSummary(makeVariant({ price: 12000, cost: 14400 }), t).figures ?? [])[1];
    expect(cost.caption).toBe(`${VARIANT_SUMMARY_MESSAGES.MARGIN}:{"percent":-20}`);
  });

  it('an unlimited variant shows "unlimited" instead of units', () => {
    const stock = (buildVariantSummary(makeVariant({ isStockTracked: false }), t).figures ?? []).at(-1);
    expect(stock?.value).toBe(INVENTORY_STATUS_MESSAGES.UNLIMITED);
    expect(stock?.suffix).toBeUndefined();
  });
});
