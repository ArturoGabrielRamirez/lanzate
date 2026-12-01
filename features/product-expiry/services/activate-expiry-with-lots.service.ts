/**
 * Activate Expiry With Lots Service
 *
 * Turns expiry tracking on for a product that has stock, in ONE transaction: it creates the initial lots
 * of all the stock without a lot and sets `tracksExpiry = true`. The lots are created WITHOUT moving
 * stock (the units already are in stock), like declareUntrackedStockService — createBatchService would
 * add them again (A10). No VariantInventory write, no movement.
 *
 * Lock order (features/stores/data/lock-branches-for-stock.data.ts): every branch of the store FOR KEY
 * SHARE → the product FOR NO KEY UPDATE → its variants FOR KEY SHARE → its stock rows FOR UPDATE (in
 * (variant_id, branch_id) order) → lots. Under those locks the product, the variants and the gaps are
 * read again, so what the person saw is compared with firm numbers. A stock row that didn't exist when
 * the rows were listed can't be locked: the self-check at the end reads the gaps again and, if one
 * showed up, rolls everything back.
 *
 * Known limitation (spec 4.2): a sale or adjustment that read `tracksExpiry = false` before taking its
 * locks can still run after this commits, and leaves stock below the lots. Not closed here.
 *
 * This service doesn't import prisma: the transaction comes from a runner in a `data` file and every
 * query lives in a `*.data.ts` that takes the `tx`.
 */

import { formatDateInTimeZone } from '@/features/global/utils/time-zone';
import { EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP } from '@/features/product-expiry/constants/expiry-activation.constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, INITIAL_LOT_ERROR_CODE_TO_MESSAGE } from '@/features/product-expiry/constants/messages';
import { createBatchesData } from '@/features/product-expiry/data/create-batches.data';
import { getStockLotGapsData } from '@/features/product-expiry/data/get-stock-lot-gaps.data';
import { listProductStockPairsData } from '@/features/product-expiry/data/list-product-stock-pairs.data';
import { lockProductForExpiryActivationData } from '@/features/product-expiry/data/lock-product-for-expiry-activation.data';
import { lockProductVariantsData } from '@/features/product-expiry/data/lock-product-variants.data';
import { runExpiryActivationTransactionData } from '@/features/product-expiry/data/run-expiry-activation-transaction.data';
import { setProductTracksExpiryData } from '@/features/product-expiry/data/set-product-tracks-expiry.data';
import type { ActivateExpiryWithLotsServiceInput, ExpectedGap, StockLotGap } from '@/features/product-expiry/types';
import { BatchStockError } from '@/features/product-expiry/utils/batch-stock-error';
import { computeBlockingCause, validateInitialLots } from '@/features/product-expiry/utils/validate-initial-lots';
import { lockVariantInventoriesData } from '@/features/sales/data/lock-variant-inventories.data';
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key';
import { lockOpenStoreBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data';

/** True when what was read under lock is exactly what the person saw (same combinations, stock and lots). */
function gapsMatchExpected(gaps: StockLotGap[], expected: ExpectedGap[]): boolean {
  if (gaps.length !== expected.length) return false;
  const seen = new Map(gaps.map((gap) => [variantBranchKey(gap.variantId, gap.branchId), gap]));
  if (seen.size !== expected.length) return false;
  const expectedKeys = new Set(expected.map((exp) => variantBranchKey(exp.variantId, exp.branchId)));
  if (expectedKeys.size !== expected.length) return false;
  return expected.every((exp) => {
    const gap = seen.get(variantBranchKey(exp.variantId, exp.branchId));
    return gap !== undefined && gap.stock === exp.stock && gap.lots === exp.lots;
  });
}

export async function activateExpiryWithLotsService(
  input: ActivateExpiryWithLotsServiceInput,
): Promise<{ lotsCreated: number }> {
  const { storeId, productId, expectedGaps, lots } = input;

  return runExpiryActivationTransactionData(async (tx) => {
    // 1. Branches of the store, FOR KEY SHARE; the ones still open come back from the same query
    const openBranches = await lockOpenStoreBranchesForStockData(tx, storeId);
    const openBranchIds = new Set(openBranches.map((branch) => branch.id));

    // 2. Product: in this store, not deleted, not tracking yet (FOR NO KEY UPDATE serializes two activations)
    const product = await lockProductForExpiryActivationData(tx, productId, storeId);
    if (!product) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
    if (product.deletedAt) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
    if (product.tracksExpiry) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_ALREADY_TRACKING_EXPIRY);

    // 3. Variants, FOR KEY SHARE (their state is read under the lock)
    const variants = await lockProductVariantsData(tx, productId);
    const variantById = new Map(variants.map((variant) => [variant.id, variant]));

    // 4. Stock rows, FOR UPDATE in (variant_id, branch_id) order
    const pairs = await listProductStockPairsData(tx, productId);
    await lockVariantInventoriesData(tx, pairs);

    // 5. Gaps with the stock already locked
    const gaps = await getStockLotGapsData({ productIds: [productId] }, tx);

    // 6. What the person saw must be what is there now (also covers "no gaps any more")
    if (gaps.length === 0 || !gapsMatchExpected(gaps, expectedGaps)) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED);
    }

    // 7. States first (same rule as the preview), then the lots themselves
    for (const gap of gaps) {
      const variant = variantById.get(gap.variantId);
      if (!variant) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
      const cause = computeBlockingCause(
        gap,
        { deletedAt: variant.deletedAt, trackInventory: variant.trackInventory },
        { isOpen: openBranchIds.has(gap.branchId) },
      );
      if (cause === 'BRANCH_CLOSED') throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_CLOSED);
      if (cause === 'VARIANT_ARCHIVED') throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
      if (cause) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_GAP_NOT_DECLARABLE);
    }

    const lotsPerGap = new Map<string, number>();
    for (const lot of lots) {
      const key = variantBranchKey(lot.variantId, lot.branchId);
      lotsPerGap.set(key, (lotsPerGap.get(key) ?? 0) + 1);
    }
    if ([...lotsPerGap.values()].some((count) => count > EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP)) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED);
    }

    const validation = validateInitialLots(gaps, lots, formatDateInTimeZone(new Date()));
    if (!validation.ok) {
      const { error } = validation;
      const messageKey = INITIAL_LOT_ERROR_CODE_TO_MESSAGE[error.code];
      if (error.code === 'SUM_MISMATCH') {
        throw new BatchStockError(messageKey, { expected: error.expected, received: error.received });
      }
      throw new Error(messageKey);
    }

    // 8. The lots, one createMany, no stock write (expiryDate at 00:00 UTC, what isBatchExpired reads)
    const receivedAt = new Date();
    const created = await createBatchesData(
      tx,
      lots.map((lot) => ({
        storeId,
        productId,
        variantId: lot.variantId,
        branchId: lot.branchId,
        batchCode: lot.batchCode?.trim() || null,
        quantity: lot.quantity,
        expiryDate: new Date(`${lot.expiryDate}T00:00:00.000Z`),
        receivedAt,
      })),
    );
    if (created !== lots.length) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.CREATE_FAILED);

    // 9. Tracking on (the product row is already ours since step 2)
    await setProductTracksExpiryData(tx, productId, storeId);

    // 10. Self-check: no gap may be left, or everything rolls back
    const remaining = await getStockLotGapsData({ productIds: [productId] }, tx);
    if (remaining.length > 0) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED);

    return { lotsCreated: created };
  });
}
