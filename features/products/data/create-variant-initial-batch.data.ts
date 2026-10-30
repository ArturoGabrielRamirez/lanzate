import type { PrismaTransactionClient } from '@/features/global/types';
import { createBatchData } from '@/features/product-expiry/data/create-batch.data';
import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import type { InitialBatchInput } from '@/features/products/types/product.types';

/**
 * Create Variant Initial Batch Data
 *
 * The opening stock of a new variant of a product that tracks expiry
 * (sales-full-audit-2026-10-28.md, A9): its first lote and the stock row of
 * that lote's branch, both with the lote's quantity, inside the product's
 * create transaction. Stock equals SUM(lots) from the first moment — never a
 * main-branch row without a lote next to a lote at another branch, which
 * counted the same units twice.
 *
 * The branch must already be validated as a live branch of the store.
 */
export async function createVariantInitialBatchData(
  tx: PrismaTransactionClient,
  input: { storeId: string; productId: string; variantId: string; batch: InitialBatchInput },
): Promise<void> {
  const { storeId, productId, variantId, batch } = input;

  await createBatchData(
    {
      storeId,
      productId,
      variantId,
      branchId: batch.branchId,
      batchCode: batch.batchCode?.trim() || null,
      quantity: batch.quantity,
      expiryDate: batch.expiryDate,
      receivedAt: new Date(),
    },
    tx,
  );

  await tx.variantInventory.create({
    data: {
      variantId,
      branchId: batch.branchId,
      quantity: batch.quantity,
      lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD,
    },
  });
}
