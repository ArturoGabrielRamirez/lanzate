import type { VariantStockWrite, VariantStockWriteInput } from '@/features/products/types/variant-stock-write.types';

/**
 * Decides what saving the product form does with the stock of one variant.
 *
 * The rule that matters: a variant that already has stock rows keeps them. Before, a number
 * typed in the form replaced every row of the variant with one row in the main branch, so saving
 * a product with stock in two branches (even to change its name) put all of it in the main one,
 * and left no movement and no line in the activity log. Now the stock of a variant that already
 * has some changes only by an adjustment (adjustInventoryAction, which leaves both). A number
 * typed in the form only counts as the first load: for a new variant or one with no rows yet.
 */
export function resolveVariantStockWrite({
  trackInventory,
  hasExplicitInventory,
  initialStock,
  isNewVariant,
  existingRowCount,
}: VariantStockWriteInput): VariantStockWrite {
  if (trackInventory === false) return 'clear-rows';
  if (hasExplicitInventory) return 'set-explicit';

  if (initialStock != null) {
    return !isNewVariant && existingRowCount > 0 ? 'keep' : 'create-initial';
  }

  return isNewVariant ? 'restore-previous' : 'keep';
}
