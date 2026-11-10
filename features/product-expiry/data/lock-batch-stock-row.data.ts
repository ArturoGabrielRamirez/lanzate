import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';
import { lockVariantInventoriesData } from '@/features/sales/data/lock-variant-inventories.data';
import { lockBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data';

/**
 * Lock Batch Stock Row Data
 *
 * First step of every lot change (A10): locks the variant × branch stock row
 * FOR UPDATE — created at 0 if it doesn't exist yet, so there is always a row
 * to lock — and returns its quantity. Callers read the lot they change only
 * AFTER this, so a sale running at the same time (which takes the same lock,
 * deductOrderStockData) can never leave them working on an old quantity.
 *
 * Before the stock row, in the order every stock writer uses
 * (lockBranchesForStockData, sales-bajo-stock-lock-order.md):
 * - the branch FOR KEY SHARE: a transfer or a branch close (branch FOR UPDATE
 *   → stock) at the same instant goes first or waits, instead of each waiting
 *   on the other when the movement or the lot is inserted;
 * - the variant FOR KEY SHARE: archiving it or deleting its product (variant
 *   FOR UPDATE → stock) goes first or waits, same reason — the insert of the
 *   movement or the lot asks for the variant through its foreign key.
 */
export async function lockBatchStockRowData(
  tx: PrismaTransactionClient,
  variantId: string,
  branchId: string,
): Promise<number> {
  await lockBranchesForStockData(tx, [branchId]);
  await tx.$queryRaw(Prisma.sql`SELECT id FROM product_variants WHERE id = ${variantId} FOR KEY SHARE`);
  await tx.variantInventory.createMany({ data: [{ variantId, branchId, quantity: 0 }], skipDuplicates: true });
  const quantities = await lockVariantInventoriesData(tx, [{ variantId, branchId }]);
  return quantities.values().next().value ?? 0;
}
