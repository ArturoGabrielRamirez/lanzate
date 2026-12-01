import type { StockLotGap, StockLotGapRow } from '@/features/product-expiry/types';
import { getVariantDisplayLabel } from '@/features/product-expiry/utils/get-variant-display-label';

/** The variants of a product, as the label needs them. */
export interface GapRowVariant {
  id: string;
  sku: string;
  attributeValues: { attributeValue: { value: string; attribute: { name: string } } }[];
}

/**
 * Turns the gaps of one product into rows ready to show: `variantLabel` is null for a product
 * with a single variant, and the label by attributes otherwise.
 */
export function buildStockLotGapRows(gaps: StockLotGap[], variants: GapRowVariant[]): StockLotGapRow[] {
  return gaps.map((gap) => {
    const variant = variants.find((v) => v.id === gap.variantId);
    const variantLabel =
      variants.length > 1 && variant
        ? getVariantDisplayLabel({
            sku: variant.sku,
            attributeValues: variant.attributeValues.map((av) => ({
              value: av.attributeValue.value,
              attribute: { name: av.attributeValue.attribute.name },
            })),
          })
        : null;
    return { ...gap, variantLabel };
  });
}
