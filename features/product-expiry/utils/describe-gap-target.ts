import type { StockLotGapRow } from '@/features/product-expiry/types';

/** "Entera · Centro", or just "Centro" for a product with one variant — what a gap's texts name. */
export function describeGapTarget(gap: Pick<StockLotGapRow, 'variantLabel' | 'branchName'>): string {
  return gap.variantLabel ? `${gap.variantLabel} · ${gap.branchName}` : gap.branchName;
}
