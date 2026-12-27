/**
 * Get expiry activation preview — service unit tests (stage 2b)
 *
 * getExpiryActivationPreviewService reads (no transaction, no locks) the gaps between stock and lots of a
 * product, splits them into declarable gaps and blocking gaps (with the cause from computeBlockingCause),
 * flags "too many gaps" and returns the open-orders summary only when the caller asks for it.
 *
 * No database: all five `*.data.ts` the service imports are replaced with `mock.module`, so nothing here
 * can reach prisma. The pure rules (computeBlockingCause, buildStockLotGapRows, messages) are the real ones.
 *
 * Simple read data (get-product-for-expiry-preview, get-store-branch-open-states, get-open-orders-summary)
 * have no unit test of their own: a mock would only repeat the code. The orders summary is covered by
 * expiry-activation-open-orders.dbtest.ts (written, not run).
 *
 * Run with the exact path: `bun test __tests__/features/product-expiry/get-expiry-activation-preview.service.test.ts`.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { EXPIRY_ACTIVATION_MAX_GAPS } from '@/features/product-expiry/constants/expiry-activation.constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { OpenOrdersSummary, StockLotGap } from '@/features/product-expiry/types';

const STORE_ID = 'store-1';
const PRODUCT_ID = 'product-1';
const VARIANT_A = 'variant-a';
const VARIANT_B = 'variant-b';
const BRANCH_1 = 'branch-1';
const BRANCH_2 = 'branch-2';

interface FakeVariant {
  id: string;
  sku: string;
  deletedAt: Date | null;
  trackInventory: boolean;
  attributeValues: { attributeValue: { value: string; attribute: { name: string } } }[];
}

interface State {
  product: { deletedAt: Date | null; tracksExpiry: boolean; variants: FakeVariant[] } | null;
  gaps: StockLotGap[];
  branches: { id: string; isOpen: boolean }[];
  summary: OpenOrdersSummary;
}

let state: State;
/** Every call to a mocked data function, in order. */
let calls: string[] = [];
let productArgs: unknown[] = [];
let gapScopes: unknown[] = [];
let summaryArgs: unknown[] = [];

const variant = (id: string, extra: Partial<FakeVariant> = {}, attrValue?: string): FakeVariant => ({
  id,
  sku: `sku-${id}`,
  deletedAt: null,
  trackInventory: true,
  attributeValues: attrValue ? [{ attributeValue: { value: attrValue, attribute: { name: 'Sabor' } } }] : [],
  ...extra,
});

const gap = (variantId: string, branchId: string, stock: number, lots = 0): StockLotGap => ({
  productId: PRODUCT_ID,
  variantId,
  branchId,
  branchName: branchId,
  stock,
  lots,
});

mock.module('@/features/product-expiry/data/get-product-for-expiry-preview.data', () => ({
  getProductForExpiryPreviewData: async (storeId: string, productId: string) => {
    calls.push('product');
    productArgs = [storeId, productId];
    return state.product;
  },
}));

mock.module('@/features/product-expiry/data/get-stock-lot-gaps.data', () => ({
  getStockLotGapsData: async (scope: unknown, tx?: unknown) => {
    calls.push(tx === undefined ? 'gaps' : 'gaps-with-tx');
    gapScopes.push(scope);
    return state.gaps;
  },
}));

mock.module('@/features/product-expiry/data/get-store-branch-open-states.data', () => ({
  getStoreBranchOpenStatesData: async () => {
    calls.push('branches');
    return state.branches;
  },
}));

mock.module('@/features/product-expiry/data/get-open-orders-summary.data', () => ({
  getOpenOrdersSummaryData: async (storeId: string, productId: string) => {
    calls.push('summary');
    summaryArgs = [storeId, productId];
    return state.summary;
  },
}));

const { getExpiryActivationPreviewService } = await import(
  '@/features/product-expiry/services/get-expiry-activation-preview.service'
);

const SUMMARY: OpenOrdersSummary = {
  count: 7,
  reservedUnits: 3,
  orders: [{ saleNumber: 9, paymentStatus: 'UNPAID' }],
};

/** Default: one variant, one open branch, a gap of 10 units with no lots, nothing blocking. */
function happyState(): State {
  return {
    product: { deletedAt: null, tracksExpiry: false, variants: [variant(VARIANT_A)] },
    gaps: [gap(VARIANT_A, BRANCH_1, 10)],
    branches: [{ id: BRANCH_1, isOpen: true }],
    summary: SUMMARY,
  };
}

function preview(
  overrides: { canActivateDirect?: boolean; canDeclareLots?: boolean; includeOrders?: boolean } = {},
) {
  return getExpiryActivationPreviewService({
    storeId: STORE_ID,
    productId: PRODUCT_ID,
    canActivateDirect: overrides.canActivateDirect ?? true,
    canDeclareLots: overrides.canDeclareLots ?? true,
    includeOrders: overrides.includeOrders ?? true,
  });
}

async function messageOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

beforeEach(() => {
  state = happyState();
  calls = [];
  productArgs = [];
  gapScopes = [];
  summaryArgs = [];
});

describe('getExpiryActivationPreviewService: product checks', () => {
  it('rejects a missing or other-store product with BATCH_NOT_FOUND before asking for gaps, branches or orders', async () => {
    state.product = null;

    expect(await messageOf(preview())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
    expect(calls).toEqual(['product']);
    expect(productArgs).toEqual([STORE_ID, PRODUCT_ID]);
  });

  it('rejects a deleted product with BATCH_TARGET_DELETED before asking for gaps or orders', async () => {
    state.product!.deletedAt = new Date('2026-01-01');

    expect(await messageOf(preview())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
    expect(calls).toEqual(['product']);
  });

  it('answers alreadyTracking with everything else empty and reads nothing more', async () => {
    state.product!.tracksExpiry = true;

    const result = await preview();

    expect(result).toMatchObject({
      alreadyTracking: true,
      gaps: [],
      blockingGaps: [],
      tooManyGaps: false,
      openOrders: null,
      canActivateDirect: true,
      canDeclareLots: true,
    });
    expect(calls).toEqual(['product']);
  });
});

describe('getExpiryActivationPreviewService: gaps', () => {
  it('returns the day of today in YYYY-MM-DD', async () => {
    expect((await preview()).today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('returns empty lists and no orders when the product has no gaps, without reading branches or orders', async () => {
    state.gaps = [];

    const result = await preview();

    expect(result).toMatchObject({ alreadyTracking: false, gaps: [], blockingGaps: [], tooManyGaps: false, openOrders: null });
    expect(calls).toEqual(['product', 'gaps']);
  });

  it('reads the gaps of this product only, outside any transaction', async () => {
    await preview();

    expect(gapScopes).toEqual([{ productIds: [PRODUCT_ID] }]);
    expect(calls).not.toContain('gaps-with-tx');
  });

  it('puts a healthy gap in gaps with no blocking gaps (single variant: no label)', async () => {
    const result = await preview();

    expect(result.gaps).toEqual([{ ...gap(VARIANT_A, BRANCH_1, 10), variantLabel: null }]);
    expect(result.blockingGaps).toEqual([]);
  });

  it('keeps a gap with some lots already in gaps when the lots do not exceed the stock', async () => {
    state.gaps = [gap(VARIANT_A, BRANCH_1, 10, 4)];

    const result = await preview();

    expect(result.gaps).toHaveLength(1);
    expect(result.blockingGaps).toEqual([]);
  });

  it('marks an archived variant as VARIANT_ARCHIVED', async () => {
    state.product!.variants = [variant(VARIANT_A, { deletedAt: new Date('2026-01-01') })];

    const result = await preview();

    expect(result.gaps).toEqual([]);
    expect(result.blockingGaps).toEqual([expect.objectContaining({ variantId: VARIANT_A, cause: 'VARIANT_ARCHIVED' })]);
  });

  it('marks a gap in a closed branch as BRANCH_CLOSED', async () => {
    state.branches = [{ id: BRANCH_1, isOpen: false }];

    const result = await preview();

    expect(result.gaps).toEqual([]);
    expect(result.blockingGaps).toEqual([expect.objectContaining({ branchId: BRANCH_1, cause: 'BRANCH_CLOSED' })]);
  });

  it('marks a gap in a branch the store no longer lists as BRANCH_CLOSED', async () => {
    state.branches = [];

    expect((await preview()).blockingGaps[0].cause).toBe('BRANCH_CLOSED');
  });

  it('marks a variant without stock control as INVENTORY_NOT_TRACKED', async () => {
    state.product!.variants = [variant(VARIANT_A, { trackInventory: false })];

    expect((await preview()).blockingGaps).toEqual([expect.objectContaining({ cause: 'INVENTORY_NOT_TRACKED' })]);
  });

  it('marks stock <= 0 as STOCK_NOT_POSITIVE (zero and negative)', async () => {
    state.gaps = [gap(VARIANT_A, BRANCH_1, 0), gap(VARIANT_A, BRANCH_2, -3)];
    state.branches = [
      { id: BRANCH_1, isOpen: true },
      { id: BRANCH_2, isOpen: true },
    ];

    const result = await preview();

    expect(result.gaps).toEqual([]);
    expect(result.blockingGaps.map((row) => row.cause)).toEqual(['STOCK_NOT_POSITIVE', 'STOCK_NOT_POSITIVE']);
  });

  it('marks lots greater than stock as LOTS_EXCEED_STOCK', async () => {
    state.gaps = [gap(VARIANT_A, BRANCH_1, 5, 8)];

    expect((await preview()).blockingGaps).toEqual([expect.objectContaining({ cause: 'LOTS_EXCEED_STOCK' })]);
  });

  it('applies the priority archived > closed branch > no stock control > stock <= 0 > lots exceed stock', async () => {
    // Every cause at once on the same gap: the first rule wins as rules drop out one by one.
    state.gaps = [gap(VARIANT_A, BRANCH_1, -1, 5)];
    state.branches = [{ id: BRANCH_1, isOpen: false }];
    state.product!.variants = [variant(VARIANT_A, { deletedAt: new Date('2026-01-01'), trackInventory: false })];
    expect((await preview()).blockingGaps[0].cause).toBe('VARIANT_ARCHIVED');

    state.product!.variants = [variant(VARIANT_A, { trackInventory: false })];
    expect((await preview()).blockingGaps[0].cause).toBe('BRANCH_CLOSED');

    state.branches = [{ id: BRANCH_1, isOpen: true }];
    expect((await preview()).blockingGaps[0].cause).toBe('INVENTORY_NOT_TRACKED');

    state.product!.variants = [variant(VARIANT_A)];
    expect((await preview()).blockingGaps[0].cause).toBe('STOCK_NOT_POSITIVE');

    state.gaps = [gap(VARIANT_A, BRANCH_1, 3, 5)];
    expect((await preview()).blockingGaps[0].cause).toBe('LOTS_EXCEED_STOCK');
  });

  it('treats a gap whose variant is not in the product as not archived and stock-controlled', async () => {
    state.gaps = [gap('ghost-variant', BRANCH_1, 10)];

    const result = await preview();

    expect(result.gaps).toHaveLength(1);
    expect(result.blockingGaps).toEqual([]);
  });

  it('splits a mix into gaps and blockingGaps keeping the order of each, each blocking gap with its own cause', async () => {
    state.product!.variants = [
      variant(VARIANT_A, {}, 'Entera'),
      variant(VARIANT_B, { trackInventory: false }, 'Descremada'),
    ];
    state.gaps = [
      gap(VARIANT_A, BRANCH_1, 10), // declarable
      gap(VARIANT_B, BRANCH_1, 5), // no stock control
      gap(VARIANT_A, BRANCH_2, 2), // branch closed
      gap(VARIANT_B, BRANCH_2, 7), // branch closed (wins over no stock control)
    ];
    state.branches = [
      { id: BRANCH_1, isOpen: true },
      { id: BRANCH_2, isOpen: false },
    ];

    const result = await preview();

    expect(result.gaps.map((row) => [row.variantId, row.branchId])).toEqual([[VARIANT_A, BRANCH_1]]);
    expect(result.blockingGaps.map((row) => [row.variantId, row.branchId, row.cause])).toEqual([
      [VARIANT_B, BRANCH_1, 'INVENTORY_NOT_TRACKED'],
      [VARIANT_A, BRANCH_2, 'BRANCH_CLOSED'],
      [VARIANT_B, BRANCH_2, 'BRANCH_CLOSED'],
    ]);
  });
});

describe('getExpiryActivationPreviewService: variant label', () => {
  it('has no label with a single variant, even when it has attributes', async () => {
    state.product!.variants = [variant(VARIANT_A, {}, 'Entera')];

    expect((await preview()).gaps[0].variantLabel).toBeNull();
  });

  it('labels every row by its attributes when the product has several variants', async () => {
    state.product!.variants = [variant(VARIANT_A, {}, 'Entera'), variant(VARIANT_B, {}, 'Descremada')];
    state.gaps = [gap(VARIANT_A, BRANCH_1, 10), gap(VARIANT_B, BRANCH_1, 4)];

    const result = await preview();

    expect(result.gaps.map((row) => row.variantLabel)).toEqual(['Entera', 'Descremada']);
  });

  it('falls back to the sku when a variant of a multi-variant product has no attributes', async () => {
    state.product!.variants = [variant(VARIANT_A), variant(VARIANT_B, {}, 'Descremada')];

    expect((await preview()).gaps[0].variantLabel).toBe(`sku-${VARIANT_A}`);
  });

  it('labels both rows when one variant is archived and the other is active (the archived one counts)', async () => {
    state.product!.variants = [
      variant(VARIANT_A, { deletedAt: new Date('2026-01-01') }, 'Entera'),
      variant(VARIANT_B, {}, 'Descremada'),
    ];
    state.gaps = [gap(VARIANT_A, BRANCH_1, 10), gap(VARIANT_B, BRANCH_1, 4)];

    const result = await preview();

    expect(result.blockingGaps).toEqual([expect.objectContaining({ variantId: VARIANT_A, variantLabel: 'Entera', cause: 'VARIANT_ARCHIVED' })]);
    expect(result.gaps).toEqual([expect.objectContaining({ variantId: VARIANT_B, variantLabel: 'Descremada' })]);
  });
});

describe('getExpiryActivationPreviewService: too many gaps', () => {
  const manyGaps = (count: number) =>
    Array.from({ length: count }, (_, index) => gap(VARIANT_A, `branch-${index}`, 10));

  it('over the limit returns only the flag: no gaps, no blocking gaps, no orders, and reads neither branches nor orders', async () => {
    state.gaps = manyGaps(EXPIRY_ACTIVATION_MAX_GAPS + 1);

    const result = await preview();

    expect(result).toMatchObject({ alreadyTracking: false, gaps: [], blockingGaps: [], tooManyGaps: true, openOrders: null });
    expect(calls).toEqual(['product', 'gaps']);
  });

  it('exactly at the limit still lists the gaps', async () => {
    state.gaps = manyGaps(EXPIRY_ACTIVATION_MAX_GAPS);
    state.branches = state.gaps.map((row) => ({ id: row.branchId, isOpen: true }));

    const result = await preview();

    expect(result.tooManyGaps).toBe(false);
    expect(result.gaps).toHaveLength(EXPIRY_ACTIVATION_MAX_GAPS);
  });

  it('keeps the permissions in the answer when there are too many gaps', async () => {
    state.gaps = manyGaps(EXPIRY_ACTIVATION_MAX_GAPS + 1);

    expect(await preview({ canActivateDirect: false, canDeclareLots: true })).toMatchObject({
      canActivateDirect: false,
      canDeclareLots: true,
    });
  });
});

describe('getExpiryActivationPreviewService: open orders summary', () => {
  it('includeOrders false: openOrders is null and the summary is never asked for', async () => {
    const result = await preview({ includeOrders: false });

    expect(result.openOrders).toBeNull();
    expect(result.gaps).toHaveLength(1);
    expect(calls).not.toContain('summary');
  });

  it('includeOrders true with declarable gaps: returns what the summary returns, asked for this store and product', async () => {
    const result = await preview({ includeOrders: true });

    expect(result.openOrders).toEqual(SUMMARY);
    expect(summaryArgs).toEqual([STORE_ID, PRODUCT_ID]);
    expect(calls.filter((call) => call === 'summary')).toHaveLength(1);
  });

  it('includeOrders true but only blocking gaps: the summary is not asked for and openOrders is null', async () => {
    state.branches = [{ id: BRANCH_1, isOpen: false }];

    const result = await preview({ includeOrders: true });

    expect(result.gaps).toEqual([]);
    expect(result.blockingGaps).toHaveLength(1);
    expect(result.openOrders).toBeNull();
    expect(calls).not.toContain('summary');
  });

  it('includeOrders true with no gaps at all: the summary is not asked for', async () => {
    state.gaps = [];

    expect((await preview({ includeOrders: true })).openOrders).toBeNull();
    expect(calls).not.toContain('summary');
  });

  it('passes the summary through when there are no open orders', async () => {
    state.summary = { count: 0, reservedUnits: 0, orders: [] };

    expect((await preview()).openOrders).toEqual({ count: 0, reservedUnits: 0, orders: [] });
  });
});

describe('getExpiryActivationPreviewService: permissions in the answer', () => {
  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ])('reflects canActivateDirect=%s and canDeclareLots=%s as given, without changing the gaps', async (canActivateDirect, canDeclareLots) => {
    const result = await preview({ canActivateDirect, canDeclareLots, includeOrders: canDeclareLots });

    expect(result.canActivateDirect).toBe(canActivateDirect);
    expect(result.canDeclareLots).toBe(canDeclareLots);
    expect(result.gaps).toHaveLength(1);
    expect(result.openOrders).toEqual(canDeclareLots ? SUMMARY : null);
  });
});
