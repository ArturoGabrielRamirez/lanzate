/**
 * buildProductSummary
 *
 * Props of the DetailSummaryCard of the product detail page: name and description, type chip,
 * state badges, optional facts (brand, variants, branches with stock) and the price and stock figures.
 */

import { describe, expect, it } from 'bun:test';

import type { DetailMetaItem } from '@/features/global/types/detail-summary-card.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { formatSummaryDate } from '@/features/global/utils/format-summary-date';
import {
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_DETAIL_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  PRODUCT_SUMMARY_MESSAGES,
  PRODUCT_UI_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from '@/features/products/constants';
import type { AdminProductDetail } from '@/features/products/types/product-detail.types';
import { buildProductSummary } from '@/features/products/utils/build-product-summary';

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

const noDecimals = (amount: number) => formatCurrency(amount).replace(',00', '');

function makeProduct(overrides: Partial<Record<string, unknown>> = {}): AdminProductDetail {
  return {
    name: 'Remera básica',
    description: 'Algodón peinado, corte regular',
    status: 'ACTIVE',
    isDigital: false,
    isFeatured: false,
    isNew: false,
    tracksExpiry: false,
    brand: 'Acme',
    createdAt: new Date(2026, 8, 12),
    variants: [{}, {}, {}, {}, {}, {}],
    priceRange: { min: 12000, max: 15500 },
    totalStock: 42,
    hasTrackedStock: true,
    unlimitedVariantCount: 0,
    branchCount: 3,
    ...overrides,
  } as unknown as AdminProductDetail;
}

describe('buildProductSummary: header', () => {
  it('fills the strip, the title, the description and the type chip', () => {
    const summary = buildProductSummary(makeProduct(), t);
    expect(summary.tag).toBe(PRODUCT_SUMMARY_MESSAGES.TAG);
    expect(summary.rev).toBe(`${PRODUCT_SUMMARY_MESSAGES.CREATED}:{"date":"${formatSummaryDate(new Date(2026, 8, 12))}"}`);
    expect(summary.title).toBe('Remera básica');
    expect(summary.subtitle).toBe('Algodón peinado, corte regular');
    expect(summary.chip).toBe(PRODUCT_DETAIL_MESSAGES.PHYSICAL);
  });

  it('a digital product says so in the chip', () => {
    expect(buildProductSummary(makeProduct({ isDigital: true }), t).chip).toBe(PRODUCT_UI_MESSAGES.DIGITAL);
  });

  it('says "no description" when the product has none (the chip stays)', () => {
    const summary = buildProductSummary(makeProduct({ description: null }), t);
    expect(summary.subtitle).toBe('global.detailsCard.noDescription');
    expect(summary.chip).toBe(PRODUCT_DETAIL_MESSAGES.PHYSICAL);
  });
});

describe('buildProductSummary: badges', () => {
  it('shows only the status for a plain product', () => {
    expect(buildProductSummary(makeProduct(), t).badges).toEqual([
      { label: PRODUCT_STATUS_MESSAGES.ACTIVE, variant: 'success' },
    ]);
  });

  it('adds featured, new and expiry only when they apply', () => {
    const labels = (buildProductSummary(makeProduct({ isFeatured: true, isNew: true, tracksExpiry: true }), t).badges ?? []).map(
      (b) => b.label,
    );
    expect(labels).toEqual([
      PRODUCT_STATUS_MESSAGES.ACTIVE,
      PRODUCT_UI_MESSAGES.FEATURED,
      PRODUCT_UI_MESSAGES.NEW,
      PRODUCT_SUMMARY_MESSAGES.EXPIRY_BADGE,
    ]);
  });
});

describe('buildProductSummary: meta', () => {
  const metaOf = (overrides: Partial<Record<string, unknown>>) =>
    (buildProductSummary(makeProduct(overrides), t).meta ?? []).filter((m): m is DetailMetaItem => Boolean(m));

  it('always shows brand, variants and branches with stock', () => {
    const meta = metaOf({});
    expect(meta.map((m) => m.value)).toEqual([
      'Acme',
      `${PRODUCT_SUMMARY_MESSAGES.VARIANTS}:{"count":6}`,
      `${PRODUCT_SUMMARY_MESSAGES.BRANCHES_WITH_STOCK}:{"count":3}`,
    ]);
    expect(meta.some((m) => m.muted)).toBe(false);
  });

  it('says "no brand", muted, when the product has none', () => {
    const [brand] = metaOf({ brand: null });
    expect(brand.value).toBe(PRODUCT_CARD_ROW_MESSAGES.NO_BRAND);
    expect(brand.muted).toBe(true);
  });

  it('greys the counts that are 0 but still shows them', () => {
    const meta = metaOf({ brand: null, variants: [], branchCount: 0 });
    expect(meta.map((m) => m.muted === true)).toEqual([true, true, true]);
    expect(meta[1].value).toBe(`${PRODUCT_SUMMARY_MESSAGES.VARIANTS}:{"count":0}`);
    expect(meta[2].value).toBe(`${PRODUCT_SUMMARY_MESSAGES.BRANCHES_WITH_STOCK}:{"count":0}`);
  });

  it('shows one variant as a count too', () => {
    expect(metaOf({ variants: [{}] })[1].value).toBe(`${PRODUCT_SUMMARY_MESSAGES.VARIANTS}:{"count":1}`);
  });
});

describe('buildProductSummary: price', () => {
  const priceFigure = (overrides: Partial<Record<string, unknown>>) =>
    (buildProductSummary(makeProduct(overrides), t).figures ?? []).find((f) => f.label === VARIANT_DETAIL_MESSAGES.PRICE_LABEL);

  it('a single price shows its decimals as the suffix', () => {
    const price = priceFigure({ priceRange: { min: 4500, max: 4500 } });
    expect(price?.value).toBe(noDecimals(4500));
    expect(price?.suffix).toBe(',00');
  });

  it('a range shows the minimum with the maximum as the suffix', () => {
    const price = priceFigure({});
    expect(price?.value).toBe(noDecimals(12000));
    expect(price?.suffix).toBe(`– ${noDecimals(15500)}`);
  });

  it('a product without variants shows no price', () => {
    expect(priceFigure({ variants: [] })).toBeUndefined();
  });
});

describe('buildProductSummary: stock', () => {
  const stockFigure = (overrides: Partial<Record<string, unknown>>) =>
    (buildProductSummary(makeProduct(overrides), t).figures ?? []).at(-1);

  it('shows the units', () => {
    const stock = stockFigure({});
    expect(stock?.label).toBe(PRODUCT_DETAIL_MESSAGES.TOTAL_STOCK);
    expect(stock?.value).toBe('42');
    expect(stock?.suffix).toBe('u.');
    expect(stock?.caption).toBeUndefined();
  });

  it('says how many variants are also unlimited', () => {
    expect(stockFigure({ unlimitedVariantCount: 2 })?.caption).toBe(`${INVENTORY_STATUS_MESSAGES.ALSO_UNLIMITED}:{"count":2}`);
  });

  it('shows "unlimited" when no variant counts its stock', () => {
    const stock = stockFigure({ hasTrackedStock: false });
    expect(stock?.value).toBe(INVENTORY_STATUS_MESSAGES.UNLIMITED);
    expect(stock?.suffix).toBeUndefined();
  });
});
