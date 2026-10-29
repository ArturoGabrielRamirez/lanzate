import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { adjustVariantStockData } from '@/features/products/data/adjust-variant-stock.data';
import { getVariantForStockAdjustmentData } from '@/features/products/data/get-variant-for-stock-adjustment.data';
import type { AdjustVariantStockInput, AppliedStockAdjustment } from '@/features/products/types/inventory.types';

/**
 * Adjust Variant Stock Service — "Ajustar stock"
 *
 * Business rules before the transaction (adjustVariantStockData):
 * - the variant exists, isn't deleted and belongs to `storeId` (already authorized);
 * - its product doesn't track expiry — that stock only moves through lotes,
 *   otherwise VariantInventory and SUM(ProductBatch) diverge;
 * - neither the product nor the variant is "Stock ilimitado" (nothing to adjust);
 * - each branch appears once; at least one row.
 *
 * Used by the dashboard dialog and by Navi (updateProductFromAiData), so no
 * path writes stock without history or reservation checks
 * (sales-full-audit-2026-10-28.md, C5).
 */
export async function adjustVariantStockService(
  input: AdjustVariantStockInput,
  storeId: string,
  actorUserId: string | null
): Promise<AppliedStockAdjustment[]> {
  if (input.adjustments.length === 0) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STOCK_ADJUSTMENT_EMPTY);
  }
  if (new Set(input.adjustments.map((a) => a.branchId)).size !== input.adjustments.length) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  const variant = await getVariantForStockAdjustmentData(input.variantId);
  if (!variant || variant.deletedAt || variant.product.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);
  }
  if (variant.product.tracksExpiry) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STOCK_MANAGED_BY_EXPIRY);
  }
  if (!variant.product.trackInventory || !variant.trackInventory) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STOCK_UNLIMITED);
  }

  return adjustVariantStockData({ ...input, storeId, actorUserId });
}
