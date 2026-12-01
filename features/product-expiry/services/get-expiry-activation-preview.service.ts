/**
 * Get Expiry Activation Preview Service
 *
 * Read-only snapshot for the "activate expiry with lots" wizard (spec 4.1): the gaps between stock and
 * lots of the product, split into the ones that can be declared as initial lots (`gaps`) and the ones that
 * can't (`blockingGaps`, with their cause from computeBlockingCause, the same rule the activation applies
 * under lock), whether there are too many of them, and the open-orders summary. No transaction and no
 * locks: the activation checks everything again when the person confirms.
 *
 * Permissions are the action's job (stage 3): it passes `canActivateDirect`, `canDeclareLots` and
 * `includeOrders` (= canDeclareLots). Without it the orders summary isn't even read.
 */

import { formatDateInTimeZone } from '@/features/global/utils/time-zone';
import { EXPIRY_ACTIVATION_MAX_GAPS } from '@/features/product-expiry/constants/expiry-activation.constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getOpenOrdersSummaryData } from '@/features/product-expiry/data/get-open-orders-summary.data';
import { getProductForExpiryPreviewData } from '@/features/product-expiry/data/get-product-for-expiry-preview.data';
import { getStockLotGapsData } from '@/features/product-expiry/data/get-stock-lot-gaps.data';
import { getStoreBranchOpenStatesData } from '@/features/product-expiry/data/get-store-branch-open-states.data';
import type {
  BlockingGapCause,
  BlockingGapRow,
  ExpiryActivationPreview,
  GetExpiryActivationPreviewServiceInput,
  StockLotGap,
  StockLotGapRow,
} from '@/features/product-expiry/types';
import { buildStockLotGapRows } from '@/features/product-expiry/utils/build-stock-lot-gap-rows';
import { computeBlockingCause } from '@/features/product-expiry/utils/validate-initial-lots';

export async function getExpiryActivationPreviewService(
  input: GetExpiryActivationPreviewServiceInput,
): Promise<ExpiryActivationPreview> {
  const { storeId, productId, canActivateDirect, canDeclareLots, includeOrders } = input;
  const empty: ExpiryActivationPreview = {
    alreadyTracking: false,
    gaps: [],
    blockingGaps: [],
    tooManyGaps: false,
    openOrders: null,
    canActivateDirect,
    canDeclareLots,
    today: formatDateInTimeZone(new Date()),
  };

  const product = await getProductForExpiryPreviewData(storeId, productId);
  if (!product) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  if (product.deletedAt) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED);
  if (product.tracksExpiry) return { ...empty, alreadyTracking: true };

  const allGaps = await getStockLotGapsData({ productIds: [productId] });
  if (allGaps.length === 0) return empty;
  // Too many to show, and the activation schema would reject them: only the flag, the wizard shows a notice
  if (allGaps.length > EXPIRY_ACTIVATION_MAX_GAPS) return { ...empty, tooManyGaps: true };

  const branchStates = await getStoreBranchOpenStatesData(storeId);
  const openBranchIds = new Set(branchStates.filter((branch) => branch.isOpen).map((branch) => branch.id));
  const variantById = new Map(product.variants.map((variant) => [variant.id, variant]));

  const declarable: StockLotGap[] = [];
  const blocking: { gap: StockLotGap; cause: BlockingGapCause }[] = [];
  for (const gap of allGaps) {
    const variant = variantById.get(gap.variantId);
    const cause = computeBlockingCause(
      gap,
      { deletedAt: variant?.deletedAt ?? null, trackInventory: variant?.trackInventory ?? true },
      { isOpen: openBranchIds.has(gap.branchId) },
    );
    if (cause) blocking.push({ gap, cause });
    else declarable.push(gap);
  }

  const labelled = (list: StockLotGap[]): StockLotGapRow[] => buildStockLotGapRows(list, product.variants);
  const gaps = labelled(declarable);
  const blockingRows = labelled(blocking.map((entry) => entry.gap));
  const blockingGaps: BlockingGapRow[] = blockingRows.map((row, index) => ({ ...row, cause: blocking[index].cause }));

  const openOrders = includeOrders && gaps.length > 0 ? await getOpenOrdersSummaryData(storeId, productId) : null;

  return { ...empty, gaps, blockingGaps, openOrders };
}
