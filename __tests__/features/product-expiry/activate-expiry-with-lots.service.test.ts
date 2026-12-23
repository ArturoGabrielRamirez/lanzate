/**
 * Activate expiry with initial lots — service unit tests (stage 2a)
 *
 * activateExpiryWithLotsService turns tracking on and creates the initial lots of the stock without a
 * lot in ONE transaction, without moving stock (no variantInventory write, no movement).
 *
 * No database: every `*.data.ts` the service imports is replaced with `mock.module` (the runner just
 * calls `run(fakeTx)`), so nothing here can reach prisma. The pure rules (validateInitialLots,
 * computeBlockingCause, messages) are the real ones. The fake tx throws if anything touches it, which
 * proves the service itself never writes through it.
 *
 * Run with the exact path: `bun test __tests__/features/product-expiry/activate-expiry-with-lots.service.test.ts`.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { ExpectedGap, InitialLotInput, StockLotGap } from '@/features/product-expiry/types';
import { BatchStockError } from '@/features/product-expiry/utils/batch-stock-error';

const STORE_ID = 'store-1';
const PRODUCT_ID = 'product-1';
const VARIANT_A = 'variant-a';
const VARIANT_B = 'variant-b';
const BRANCH_1 = 'branch-1';
const BRANCH_2 = 'branch-2';
const FUTURE_DAY = '2099-01-31';

/** Every step, in the order the service ran it. */
let calls: string[] = [];

/** The fake tx: any property access means the service tried to use the transaction itself. */
const fakeTx = new Proxy(
  {},
  {
    get(_target, property) {
      throw new Error(`the service touched tx.${String(property)} directly`);
    },
  },
);

interface State {
  openBranches: { id: string; isMain: boolean; createdAt: Date }[];
  product: { deletedAt: Date | null; tracksExpiry: boolean } | null;
  variants: { id: string; deletedAt: Date | null; trackInventory: boolean }[];
  pairs: { variantId: string; branchId: string }[];
  /** What getStockLotGapsData returns, call by call (the last one repeats). */
  gapReads: StockLotGap[][];
  createdCount: number | null;
}

let state: State;
let gapReadIndex = 0;
let createdRows: Record<string, unknown>[] = [];
let lockedPairs: unknown[] = [];
let trackingArgs: unknown[] = [];
let runnerCalls = 0;

const gap = (variantId: string, branchId: string, stock: number, lots = 0): StockLotGap => ({
  productId: PRODUCT_ID,
  variantId,
  branchId,
  branchName: branchId,
  stock,
  lots,
});

const lot = (variantId: string, branchId: string, quantity: number, extra: Partial<InitialLotInput> = {}): InitialLotInput => ({
  variantId,
  branchId,
  quantity,
  expiryDate: FUTURE_DAY,
  ...extra,
});

const expected = (variantId: string, branchId: string, stock: number, lots = 0): ExpectedGap => ({ variantId, branchId, stock, lots });

mock.module('@/features/product-expiry/data/run-expiry-activation-transaction.data', () => ({
  runExpiryActivationTransactionData: async (run: (tx: unknown) => Promise<unknown>) => {
    runnerCalls += 1;
    calls.push('runner');
    return run(fakeTx);
  },
}));

mock.module('@/features/stores/data/lock-branches-for-stock.data', () => ({
  lockOpenStoreBranchesForStockData: async (_tx: unknown, storeId: string) => {
    calls.push(`branches:${storeId}`);
    return state.openBranches;
  },
}));

mock.module('@/features/product-expiry/data/lock-product-for-expiry-activation.data', () => ({
  lockProductForExpiryActivationData: async (_tx: unknown, productId: string, storeId: string) => {
    calls.push(`product:${productId}:${storeId}`);
    return state.product;
  },
}));

mock.module('@/features/product-expiry/data/lock-product-variants.data', () => ({
  lockProductVariantsData: async (_tx: unknown, productId: string) => {
    calls.push(`variants:${productId}`);
    return state.variants;
  },
}));

mock.module('@/features/product-expiry/data/list-product-stock-pairs.data', () => ({
  listProductStockPairsData: async (_tx: unknown, productId: string) => {
    calls.push(`pairs:${productId}`);
    return state.pairs;
  },
}));

mock.module('@/features/sales/data/lock-variant-inventories.data', () => ({
  lockVariantInventoriesData: async (_tx: unknown, pairs: unknown[]) => {
    calls.push('stock-rows');
    lockedPairs = pairs;
    return new Map<string, number>();
  },
}));

mock.module('@/features/product-expiry/data/get-stock-lot-gaps.data', () => ({
  getStockLotGapsData: async (scope: { productIds: string[] }, tx: unknown) => {
    calls.push(`gaps:${scope.productIds.join(',')}:${tx === fakeTx ? 'tx' : 'NO-TX'}`);
    const reads = state.gapReads;
    const result = reads[Math.min(gapReadIndex, reads.length - 1)];
    gapReadIndex += 1;
    return result;
  },
}));

mock.module('@/features/product-expiry/data/create-batches.data', () => ({
  createBatchesData: async (_tx: unknown, rows: Record<string, unknown>[]) => {
    calls.push('create-lots');
    createdRows = rows;
    return state.createdCount ?? rows.length;
  },
}));

mock.module('@/features/product-expiry/data/set-product-tracks-expiry.data', () => ({
  setProductTracksExpiryData: async (_tx: unknown, productId: string, storeId: string) => {
    calls.push('set-tracks-expiry');
    trackingArgs = [productId, storeId];
  },
}));

const { activateExpiryWithLotsService } = await import('@/features/product-expiry/services/activate-expiry-with-lots.service');

/** Default: one variant in one open branch with 10 units and no lots, nothing wrong. */
function happyState(): State {
  return {
    openBranches: [{ id: BRANCH_1, isMain: true, createdAt: new Date('2026-01-01') }],
    product: { deletedAt: null, tracksExpiry: false },
    variants: [{ id: VARIANT_A, deletedAt: null, trackInventory: true }],
    pairs: [{ variantId: VARIANT_A, branchId: BRANCH_1 }],
    // 1st read (before) has the gap; 2nd read (self-check after creating) has none
    gapReads: [[gap(VARIANT_A, BRANCH_1, 10)], []],
    createdCount: null,
  };
}

function run(overrides: { expectedGaps?: ExpectedGap[]; lots?: InitialLotInput[] } = {}) {
  return activateExpiryWithLotsService({
    storeId: STORE_ID,
    productId: PRODUCT_ID,
    createdByUserId: 'user-1',
    expectedGaps: overrides.expectedGaps ?? [expected(VARIANT_A, BRANCH_1, 10)],
    lots: overrides.lots ?? [lot(VARIANT_A, BRANCH_1, 10)],
  });
}

/** Awaits a call and returns the error it threw, or null. */
async function errorOf(promise: Promise<unknown>): Promise<Error | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error as Error;
  }
}

async function messageOf(promise: Promise<unknown>): Promise<string | null> {
  return (await errorOf(promise))?.message ?? null;
}

beforeEach(() => {
  calls = [];
  state = happyState();
  gapReadIndex = 0;
  createdRows = [];
  lockedPairs = [];
  trackingArgs = [];
  runnerCalls = 0;
});

describe('activateExpiryWithLotsService: happy path', () => {
  it('creates the lots, turns tracking on and returns how many lots it created', async () => {
    expect(await run()).toEqual({ lotsCreated: 1 });
    expect(runnerCalls).toBe(1);
  });

  it('takes the locks in the project order and writes lots, then tracking, then self-checks', async () => {
    await run();
    expect(calls).toEqual([
      'runner',
      `branches:${STORE_ID}`,
      `product:${PRODUCT_ID}:${STORE_ID}`,
      `variants:${PRODUCT_ID}`,
      `pairs:${PRODUCT_ID}`,
      'stock-rows',
      `gaps:${PRODUCT_ID}:tx`,
      'create-lots',
      'set-tracks-expiry',
      `gaps:${PRODUCT_ID}:tx`,
    ]);
  });

  it('locks the stock rows of the pairs it listed', async () => {
    state.pairs = [
      { variantId: VARIANT_A, branchId: BRANCH_1 },
      { variantId: VARIANT_B, branchId: BRANCH_1 },
    ];
    await run();
    expect(lockedPairs).toEqual(state.pairs);
  });

  it('sets tracksExpiry only AFTER the lots exist', async () => {
    await run();
    expect(calls.indexOf('set-tracks-expiry')).toBeGreaterThan(calls.indexOf('create-lots'));
    expect(trackingArgs).toEqual([PRODUCT_ID, STORE_ID]);
  });

  it('never uses the tx itself (no stock write, no movement): only the data functions run', async () => {
    // fakeTx throws on any property access, so reaching here means no direct tx call happened
    expect(await errorOf(run())).toBeNull();
  });

  it('passes the right rows to createBatchesData (store/product from the server, UTC midnight, trimmed code)', async () => {
    const before = Date.now();
    await run({ lots: [lot(VARIANT_A, BRANCH_1, 10, { batchCode: '  L-01  ' })] });
    const after = Date.now();

    expect(createdRows).toHaveLength(1);
    const row = createdRows[0] as { receivedAt: Date; expiryDate: Date } & Record<string, unknown>;
    expect(row).toMatchObject({
      storeId: STORE_ID,
      productId: PRODUCT_ID,
      variantId: VARIANT_A,
      branchId: BRANCH_1,
      batchCode: 'L-01',
      quantity: 10,
    });
    expect(row.expiryDate.toISOString()).toBe('2099-01-31T00:00:00.000Z');
    expect(row.receivedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(row.receivedAt.getTime()).toBeLessThanOrEqual(after);
  });

  it('stores an empty or blank code, or none, as null', async () => {
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 6)], []];
    await run({
      expectedGaps: [expected(VARIANT_A, BRANCH_1, 6)],
      lots: [lot(VARIANT_A, BRANCH_1, 2, { batchCode: '' }), lot(VARIANT_A, BRANCH_1, 2, { batchCode: '   ' }), lot(VARIANT_A, BRANCH_1, 2)],
    });
    expect((createdRows as { batchCode: string | null }[]).map((row) => row.batchCode)).toEqual([null, null, null]);
  });

  it('splits one gap into several lots, all with the same receivedAt', async () => {
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 10)], []];
    const result = await run({
      lots: [lot(VARIANT_A, BRANCH_1, 4, { expiryDate: '2099-01-31' }), lot(VARIANT_A, BRANCH_1, 6, { expiryDate: '2099-03-01' })],
    });
    expect(result).toEqual({ lotsCreated: 2 });
    const rows = createdRows as { quantity: number; receivedAt: Date; expiryDate: Date }[];
    expect(rows.map((row) => row.quantity)).toEqual([4, 6]);
    expect(rows[0].receivedAt).toBe(rows[1].receivedAt);
  });

  it('handles several variants and branches, and a gap that already has loose lots (declares only the difference)', async () => {
    state.openBranches = [
      { id: BRANCH_1, isMain: true, createdAt: new Date('2026-01-01') },
      { id: BRANCH_2, isMain: false, createdAt: new Date('2026-01-02') },
    ];
    state.variants = [
      { id: VARIANT_A, deletedAt: null, trackInventory: true },
      { id: VARIANT_B, deletedAt: null, trackInventory: true },
    ];
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 10, 4), gap(VARIANT_B, BRANCH_2, 3)], []];

    const result = await run({
      expectedGaps: [expected(VARIANT_B, BRANCH_2, 3), expected(VARIANT_A, BRANCH_1, 10, 4)], // order doesn't matter
      lots: [lot(VARIANT_A, BRANCH_1, 6), lot(VARIANT_B, BRANCH_2, 3)],
    });
    expect(result).toEqual({ lotsCreated: 2 });
  });
});

describe('activateExpiryWithLotsService: product rejections', () => {
  it('BATCH_NOT_FOUND when the product is not in the store (or doesn\'t exist), before anything else is read', async () => {
    state.product = null;
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
    expect(calls).not.toContain(`variants:${PRODUCT_ID}`);
    expect(calls).not.toContain('create-lots');
    expect(calls).not.toContain('set-tracks-expiry');
  });

  it('BATCH_TARGET_DELETED when the product is deleted', async () => {
    state.product = { deletedAt: new Date(), tracksExpiry: false };
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
    expect(calls).not.toContain('create-lots');
  });

  it('PRODUCT_ALREADY_TRACKING_EXPIRY when it already tracks (double submit), without creating anything', async () => {
    state.product = { deletedAt: null, tracksExpiry: true };
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_ALREADY_TRACKING_EXPIRY);
    expect(calls).not.toContain('create-lots');
    expect(calls).not.toContain('set-tracks-expiry');
    expect(calls).not.toContain('stock-rows');
  });

  it('a deleted product that also tracks is reported as deleted (deleted is checked first)', async () => {
    state.product = { deletedAt: new Date(), tracksExpiry: true };
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
  });
});

describe('activateExpiryWithLotsService: STOCK_LOT_GAP_CHANGED (what the person saw vs. what is there)', () => {
  const changed = PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED;

  async function expectChangedAndNothingWritten(promise: Promise<unknown>) {
    expect(await messageOf(promise)).toBe(changed);
    expect(calls).not.toContain('create-lots');
    expect(calls).not.toContain('set-tracks-expiry');
  }

  it('the stock changed since the preview', async () => {
    await expectChangedAndNothingWritten(run({ expectedGaps: [expected(VARIANT_A, BRANCH_1, 12)] }));
  });

  it('the lots changed since the preview', async () => {
    await expectChangedAndNothingWritten(run({ expectedGaps: [expected(VARIANT_A, BRANCH_1, 10, 2)] }));
  });

  it('there are no gaps any more (someone declared them meanwhile)', async () => {
    state.gapReads = [[]];
    await expectChangedAndNothingWritten(run());
  });

  it('a gap appeared that the person did not see', async () => {
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 10), gap(VARIANT_A, BRANCH_2, 2)]];
    await expectChangedAndNothingWritten(run());
  });

  it('a gap the person saw is gone', async () => {
    await expectChangedAndNothingWritten(
      run({ expectedGaps: [expected(VARIANT_A, BRANCH_1, 10), expected(VARIANT_B, BRANCH_1, 3)] }),
    );
  });

  it('same number of gaps but a different combination', async () => {
    await expectChangedAndNothingWritten(run({ expectedGaps: [expected(VARIANT_B, BRANCH_1, 10)] }));
  });

  it('expectedGaps with the same combination twice does not match one real gap', async () => {
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 10), gap(VARIANT_B, BRANCH_1, 10)]];
    await expectChangedAndNothingWritten(
      run({ expectedGaps: [expected(VARIANT_A, BRANCH_1, 10), expected(VARIANT_A, BRANCH_1, 10)] }),
    );
  });

  it('when expectedGaps match but the branch closed meanwhile, the precise cause wins (BATCH_BRANCH_CLOSED)', async () => {
    state.openBranches = [];
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_CLOSED);
  });

  it('the self-check at the end throws if a gap is left, and nothing is returned', async () => {
    // 2nd read: a stock row that didn't exist when the rows were locked showed up
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 10)], [gap(VARIANT_B, BRANCH_1, 4)]];
    expect(await messageOf(run())).toBe(changed);
    // it ran after create + set (the throw is what makes the transaction roll them back)
    expect(calls).toContain('create-lots');
    expect(calls).toContain('set-tracks-expiry');
    expect(calls.filter((call) => call.startsWith('gaps:'))).toHaveLength(2);
  });
});

describe('activateExpiryWithLotsService: states of the gaps (same rule as the preview)', () => {
  it('BATCH_BRANCH_CLOSED when the branch of a gap is no longer open', async () => {
    state.openBranches = [];
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_CLOSED);
    expect(calls).not.toContain('create-lots');
  });

  it('BATCH_BRANCH_CLOSED when only one of two branches is closed', async () => {
    state.variants = [{ id: VARIANT_A, deletedAt: null, trackInventory: true }];
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 5), gap(VARIANT_A, BRANCH_2, 5)], []];
    expect(
      await messageOf(
        run({
          expectedGaps: [expected(VARIANT_A, BRANCH_1, 5), expected(VARIANT_A, BRANCH_2, 5)],
          lots: [lot(VARIANT_A, BRANCH_1, 5), lot(VARIANT_A, BRANCH_2, 5)],
        }),
      ),
    ).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_CLOSED);
  });

  it('BATCH_TARGET_DELETED when the variant is archived', async () => {
    state.variants = [{ id: VARIANT_A, deletedAt: new Date(), trackInventory: true }];
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
    expect(calls).not.toContain('create-lots');
  });

  it('BATCH_NOT_FOUND when the stock row belongs to a variant the product no longer lists', async () => {
    state.variants = [];
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  });

  it('INITIAL_LOTS_GAP_NOT_DECLARABLE when the variant does not control stock', async () => {
    state.variants = [{ id: VARIANT_A, deletedAt: null, trackInventory: false }];
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_GAP_NOT_DECLARABLE);
    expect(calls).not.toContain('create-lots');
  });

  it('INITIAL_LOTS_GAP_NOT_DECLARABLE when the lots already exceed the stock', async () => {
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 5, 8)]];
    expect(await messageOf(run({ expectedGaps: [expected(VARIANT_A, BRANCH_1, 5, 8)] }))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_GAP_NOT_DECLARABLE,
    );
  });

  it('INITIAL_LOTS_GAP_NOT_DECLARABLE when the stock is not positive', async () => {
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, -2)]];
    expect(await messageOf(run({ expectedGaps: [expected(VARIANT_A, BRANCH_1, -2)] }))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_GAP_NOT_DECLARABLE,
    );
  });

  it('archived wins over closed branch and over not-tracked (same priority as computeBlockingCause)', async () => {
    state.openBranches = [];
    state.variants = [{ id: VARIANT_A, deletedAt: new Date(), trackInventory: false }];
    // computeBlockingCause checks VARIANT_ARCHIVED first
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
  });
});

describe('activateExpiryWithLotsService: validation of the lots', () => {
  it('SUM_MISMATCH is a BatchStockError carrying {expected, received}', async () => {
    const error = await errorOf(run({ lots: [lot(VARIANT_A, BRANCH_1, 7)] }));
    expect(error).toBeInstanceOf(BatchStockError);
    expect(error?.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_SUM_MISMATCH);
    expect((error as BatchStockError).messageValues).toEqual({ expected: 10, received: 7 });
    expect(calls).not.toContain('create-lots');
  });

  it('SUM_MISMATCH counts only the difference when the gap has loose lots', async () => {
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 10, 4)]];
    const error = await errorOf(run({ expectedGaps: [expected(VARIANT_A, BRANCH_1, 10, 4)], lots: [lot(VARIANT_A, BRANCH_1, 10)] }));
    expect((error as BatchStockError).messageValues).toEqual({ expected: 6, received: 10 });
  });

  it('MISSING_LOTS when a gap gets no lot', async () => {
    expect(await messageOf(run({ lots: [] }))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_MISSING);
  });

  it('UNEXPECTED_LOT when a lot lands where there is no gap', async () => {
    expect(await messageOf(run({ lots: [lot(VARIANT_A, BRANCH_1, 10), lot(VARIANT_B, BRANCH_1, 1)] }))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_UNEXPECTED,
    );
  });

  it('rejects quantity 0, a negative one and a fraction', async () => {
    for (const quantity of [0, -1, 2.5]) {
      calls = [];
      gapReadIndex = 0;
      expect(await messageOf(run({ lots: [lot(VARIANT_A, BRANCH_1, quantity)] }))).toBe(
        PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_INVALID_QUANTITY,
      );
      expect(calls).not.toContain('create-lots');
    }
  });

  it('rejects an invalid date and a date in the past', async () => {
    expect(await messageOf(run({ lots: [lot(VARIANT_A, BRANCH_1, 10, { expiryDate: '2099-02-30' })] }))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOT_DATE_INVALID,
    );
    gapReadIndex = 0;
    expect(await messageOf(run({ lots: [lot(VARIANT_A, BRANCH_1, 10, { expiryDate: '2000-01-01' })] }))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOT_DATE_IN_PAST,
    );
    expect(calls).not.toContain('create-lots');
  });

  it('rejects more than 50 lots for one variant x branch with INITIAL_LOTS_TOO_MANY_PER_GAP and {max: 50}, before creating anything', async () => {
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 51)], []];
    const lots = Array.from({ length: 51 }, () => lot(VARIANT_A, BRANCH_1, 1));
    const error = await errorOf(run({ expectedGaps: [expected(VARIANT_A, BRANCH_1, 51)], lots }));
    expect(error).toBeInstanceOf(BatchStockError);
    expect(error?.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_TOO_MANY_PER_GAP);
    expect((error as BatchStockError).messageValues).toEqual({ max: 50 });
    expect(calls).not.toContain('create-lots');
    expect(calls).not.toContain('set-tracks-expiry');
  });

  it('accepts exactly 50 lots for one variant x branch', async () => {
    state.gapReads = [[gap(VARIANT_A, BRANCH_1, 50)], []];
    const lots = Array.from({ length: 50 }, () => lot(VARIANT_A, BRANCH_1, 1));
    expect(await run({ expectedGaps: [expected(VARIANT_A, BRANCH_1, 50)], lots })).toEqual({ lotsCreated: 50 });
  });
});

describe('activateExpiryWithLotsService: creating the lots', () => {
  it('CREATE_FAILED when createMany inserts fewer rows than asked, and tracking is not turned on', async () => {
    state.createdCount = 0;
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.CREATE_FAILED);
    expect(calls).not.toContain('set-tracks-expiry');
  });

  it('CREATE_FAILED when the count is higher than asked too', async () => {
    state.createdCount = 2;
    expect(await messageOf(run())).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.CREATE_FAILED);
    expect(calls).not.toContain('set-tracks-expiry');
  });
});
