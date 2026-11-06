import type { PrismaTransactionClient } from '@/features/global/types';
import { lockVariantInventoriesData } from '@/features/sales/data/lock-variant-inventories.data';

/**
 * Lock Batch Stock Row Data
 *
 * First step of every lot change (A10): locks the variant × branch stock row
 * FOR UPDATE — created at 0 if it doesn't exist yet, so there is always a row
 * to lock — and returns its quantity. Callers read the lot they change only
 * AFTER this, so a sale running at the same time (which takes the same lock,
 * deductOrderStockData) can never leave them working on an old quantity.
 */
export async function lockBatchStockRowData(
  tx: PrismaTransactionClient,
  variantId: string,
  branchId: string,
): Promise<number> {
  await tx.variantInventory.createMany({ data: [{ variantId, branchId, quantity: 0 }], skipDuplicates: true });
  const quantities = await lockVariantInventoriesData(tx, [{ variantId, branchId }]);
  return quantities.values().next().value ?? 0;
}
