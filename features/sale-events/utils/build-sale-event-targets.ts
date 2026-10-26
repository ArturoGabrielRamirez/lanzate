import type { BuiltSaleEventTargets, SaleEventProductSelection } from '@/features/sale-events/types';

/**
 * Build Sale Event Targets
 *
 * Turns the campaign form selection (one entry per picked product) into what
 * is saved (point 10):
 * - "all variants" → the whole product (variants created later included);
 * - "pick variants" with every variant ticked → also the whole product, so new
 *   variants join too;
 * - "pick variants" with some ticked → only those variants;
 * - "pick variants" with none ticked → reported in productsWithoutVariants so
 *   the form blocks saving.
 */
export function buildSaleEventTargets(selections: SaleEventProductSelection[]): BuiltSaleEventTargets {
  const productIds: string[] = [];
  const variantIds: string[] = [];
  const productsWithoutVariants: string[] = [];

  for (const selection of selections) {
    if (selection.mode === 'all') {
      productIds.push(selection.productId);
      continue;
    }

    const valid = new Set(selection.allVariantIds);
    const picked = [...new Set(selection.selectedVariantIds)].filter((id) => valid.has(id));

    if (picked.length === 0) productsWithoutVariants.push(selection.productId);
    else if (picked.length === valid.size) productIds.push(selection.productId);
    else variantIds.push(...picked);
  }

  return { productIds, variantIds, productsWithoutVariants };
}
