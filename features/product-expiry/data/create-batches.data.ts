import type { PrismaTransactionClient } from '@/features/global/types';
import type { CreateBatchDataInput } from '@/features/product-expiry/types';

/**
 * Create Batches Data
 *
 * Inserts several ProductBatch rows with one `createMany`, and nothing else: no `variantInventory` write
 * and no movement, because the initial lots of the activation describe units already in stock. (The
 * single-lot version, `createBatchData`, sits next to this one.) Returns how many rows were inserted.
 */
export async function createBatchesData(
  tx: PrismaTransactionClient,
  rows: (CreateBatchDataInput & { variantId: string })[],
): Promise<number> {
  const result = await tx.productBatch.createMany({
    data: rows.map((row) => ({
      storeId: row.storeId,
      productId: row.productId,
      variantId: row.variantId,
      branchId: row.branchId,
      batchCode: row.batchCode ?? null,
      quantity: row.quantity,
      expiryDate: row.expiryDate,
      receivedAt: row.receivedAt,
    })),
  });
  return result.count;
}
