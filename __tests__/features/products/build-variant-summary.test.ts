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
    barcode: '7791234567890',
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

const text = (node: unknown) => JSON.stringify(node);

describe('buildVariantSummary: title and subtitle', () => {
  it('with two attributes the title is the product, the accent the values and the subtitle the SKU', () => {
    const summary = buildVariantSummary(makeVariant(), t);
    expect(summary.title).toBe('Remera básica');
    expect(summary.titleAccent).toBe('Rojo / M');
    expect(text(summary.subtitle)).toContain('REM-ROJ-M');
    expect(text(summary.subtitle)).not.toContain('Remera básica');
  });

  it('with three attributes the title is only the values and the subtitle has the product and the SKU', () => {
    const summary = buildVariantSummary(makeVariant({ attributeValues: attrs('Rojo', 'M', 'Algodón') }), t);
    expect(summary.title).toBe('Rojo / M / Algodón');
    expect(summary.titleAccent).toBeUndefined();
    expect(text(summary.subtitle)).toContain('Remera básica');
    expect(text(summary.subtitle)).toContain('REM-ROJ-M');
  });

  it('with no attributes (a simple product) the title is the product and the subtitle the SKU', () => {
    const summary = buildVariantSummary(makeVariant({ attributeValues: [] }), t);
    expect(summary.title).toBe('Remera básica');
    expect(summary.titleAccent).toBeUndefined();
    expect(text(summary.subtitle)).toContain('REM-ROJ-M');
  });

  it('with six attributes the title lists them all', () => {
    const summary = buildVariantSummary(makeVariant({ attributeValues: attrs('a', 'b', 'c', 'd', 'e', 'f') }), t);
    expect(summary.title).toBe('a / b / c / d / e / f');
  });

  it('the SKU is never in the strip', () => {
    expect(text(buildVariantSummary(makeVariant(), t).rev)).not.toContain('REM-ROJ-M');
  });

  it('shows the barcode in the strip', () => {
    const summary = buildVariantSummary(makeVariant(), t);
    expect(summary.tag).toBe(VARIANT_SUMMARY_MESSAGES.TAG);
    expect(text(summary.rev)).toContain('7791234567890');
    expect(text(summary.rev)).toContain(VARIANT_DETAIL_MESSAGES.BARCODE_LABEL);
  });

  it('says "no barcode" in the strip when the variant has none', () => {
    expect(buildVariantSummary(makeVariant({ barcode: null }), t).rev).toBe(VARIANT_DETAIL_MESSAGES.NO_BARCODE);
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
  const metaOf = (overrides: Partial<Record<string, unknown>>) =>
    (buildVariantSummary(makeVariant(overrides), t).meta ?? []).filter((m): m is DetailMetaItem => Boolean(m));

  it('always shows the branches, the low ones and the ones out of stock', () => {
    const meta = metaOf({ inventory: [inv('a', 3), inv('b', 40), inv('c', 0)] });
    expect(meta.map((m) => m.value)).toEqual([
      `${VARIANT_SUMMARY_MESSAGES.BRANCHES}:{"count":3}`,
      `${VARIANT_SUMMARY_MESSAGES.LOW_BRANCHES}:{"count":1}`,
      `${VARIANT_SUMMARY_MESSAGES.OUT_BRANCHES}:{"count":1}`,
    ]);
    expect(meta.some((m) => m.muted)).toBe(false);
  });

  it('greys low and out of stock when there are none, but still shows them', () => {
    const meta = metaOf({});
    expect(meta.map((m) => m.value)).toEqual([
      `${VARIANT_SUMMARY_MESSAGES.BRANCHES}:{"count":2}`,
      `${VARIANT_SUMMARY_MESSAGES.LOW_BRANCHES}:{"count":0}`,
      `${VARIANT_SUMMARY_MESSAGES.OUT_BRANCHES}:{"count":0}`,
    ]);
    expect(meta.map((m) => m.muted === true)).toEqual([false, true, true]);
  });

  it('an unlimited variant counts no low or out of stock branches', () => {
    const meta = metaOf({ isStockTracked: false, inventory: [inv('a', 0), inv('b', 3)] });
    expect(meta.map((m) => m.value)).toEqual([
      `${VARIANT_SUMMARY_MESSAGES.BRANCHES}:{"count":2}`,
      `${VARIANT_SUMMARY_MESSAGES.LOW_BRANCHES}:{"count":0}`,
      `${VARIANT_SUMMARY_MESSAGES.OUT_BRANCHES}:{"count":0}`,
    ]);
  });

  it('greys the branch count when the variant is in no branch', () => {
    expect(metaOf({ inventory: [] })[0].muted).toBe(true);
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
