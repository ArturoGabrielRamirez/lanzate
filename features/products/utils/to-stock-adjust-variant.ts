import type { ProductListItem } from '@/features/products/types';
import type { VariantStockAdjustProps } from '@/features/products/types/variant-stock-adjust.types';
import { isStockTracked } from '@/features/products/utils/is-stock-tracked';

/**
 * Adapts a variant of the products list to what the stock pencil (`VariantStockAdjust`) takes.
 *
 * The list rows carry the stock per branch only as far as the table needs it; the pencil also needs
 * the id of each branch and its low-stock threshold. A row without them (the storefront builds rows
 * by hand) is left out, so a variant whose branches cannot be told apart gets no adjustment, only
 * the number.
 */
export function toStockAdjustVariant(
  product: Pick<ProductListItem, 'trackInventory' | 'tracksExpiry'>,
  variant: ProductListItem['variants'][number],
): VariantStockAdjustProps['variant'] {
  return {
    id: variant.id,
    sku: variant.sku,
    isStockTracked: isStockTracked({
      productTrackInventory: product.trackInventory,
      variantTrackInventory: variant.trackInventory,
    }),
    tracksExpiry: product.tracksExpiry,
    inventory: variant.inventory.flatMap((row) =>
      row.branchId === undefined || row.lowStockThreshold === undefined
        ? []
        : [{ branchId: row.branchId, branchName: row.branchName, quantity: row.quantity, lowStockThreshold: row.lowStockThreshold }],
    ),
  };
}
