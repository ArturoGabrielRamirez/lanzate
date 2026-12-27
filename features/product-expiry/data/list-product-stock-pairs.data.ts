import type { PrismaTransactionClient } from '@/features/global/types';
import type { VariantBranchKey } from '@/features/sales/types/order-stock.types';

/**
 * List Product Stock Pairs Data
 *
 * The variant × branch pairs that have a `variant_inventory` row for the product, without locking: the
 * list `lockVariantInventoriesData` then locks FOR UPDATE (step 4 of the activation with initial lots).
 * A row created after this read has nothing to lock; the final self-check of the activation covers it.
 */
export async function listProductStockPairsData(
  tx: PrismaTransactionClient,
  productId: string,
): Promise<VariantBranchKey[]> {
  return tx.variantInventory.findMany({
    where: { variant: { productId } },
    select: { variantId: true, branchId: true },
    orderBy: [{ variantId: 'asc' }, { branchId: 'asc' }],
  });
}
