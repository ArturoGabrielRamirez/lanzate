import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { adjustInventoryData } from '@/features/products/data/adjust-inventory.data';
import { getInventoryAdjustContextData } from '@/features/products/data/get-inventory-adjust-context.data';
import type { AdjustInventoryInput, AdjustInventoryResult } from '@/features/products/types/adjust-inventory.types';
import { isStockTracked } from '@/features/products/utils/is-stock-tracked';

/**
 * Business logic of a stock adjustment: units in or out of a branch.
 * - The branch and the variant have to belong to the store the user is allowed in (the caller
 *   verified the permission with requireStoreAccessForAction).
 * - An archived variant ("Eliminar variante" with sales) took its stock to 0 and can't be sold:
 *   its stock doesn't change anymore (sales-bajo-archived-variant-stock.md).
 * - A variant that does not count its stock (unlimited) has no quantity to adjust.
 * - A product with expiry tracking moves its stock only through batches, otherwise the stock and
 *   the sum of its batches would diverge (same rule as updateInventoryService).
 */
export async function adjustInventoryService(
  input: AdjustInventoryInput,
  storeId: string,
  userId: string | null,
): Promise<AdjustInventoryResult> {
  const { branch, variant } = await getInventoryAdjustContextData(input.variantId, input.branchId);

  if (!branch || branch.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }
  if (!variant || variant.product.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);
  }
  if (variant.deletedAt) {
    throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_ARCHIVED);
  }
  if (variant.product.tracksExpiry) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STOCK_MANAGED_BY_EXPIRY);
  }
  if (!isStockTracked({ productTrackInventory: variant.product.trackInventory, variantTrackInventory: variant.trackInventory })) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STOCK_NOT_TRACKED);
  }

  return adjustInventoryData({ ...input, userId });
}
