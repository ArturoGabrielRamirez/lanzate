import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { lockBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data';

/**
 * Lock Batch Location Data
 *
 * For a service that read a lot's variant and branch OUTSIDE its transaction
 * (approving a report, resolving a supplier claim): locks that branch
 * (lockBranchesForStockData, the first lock of every stock writer) and re-reads
 * the lot. Closing a branch with "transfer" moves its lots with units to the
 * destination branch; if that happened between the read outside and this
 * lock, the caller would move the stock of the old branch while the lot is
 * already in the new one. Rejected with BATCH_MOVED_MEANWHILE ("try again":
 * the retry reads the new branch).
 *
 * Once this returns, the lot can't move until the transaction ends: closing a
 * branch takes it FOR UPDATE, which waits for this lock.
 *
 * Returns whether the lot's branch is closed (a "discard" close leaves its
 * lots where they are, at 0): the caller decides what that means.
 *
 * sales-bajo-stock-lock-order.md (1054).
 */
export async function lockBatchLocationData(
  tx: PrismaTransactionClient,
  batchId: string,
  expected: { variantId: string | null; branchId: string },
): Promise<{ branchClosed: boolean }> {
  await lockBranchesForStockData(tx, [expected.branchId]);

  const lot = await tx.productBatch.findUniqueOrThrow({
    where: { id: batchId },
    select: { variantId: true, branchId: true, branch: { select: { deletedAt: true } } },
  });
  if (lot.branchId !== expected.branchId || lot.variantId !== expected.variantId) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_MOVED_MEANWHILE);
  }
  return { branchClosed: lot.branch.deletedAt !== null };
}
