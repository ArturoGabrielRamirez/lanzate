import type { PrismaTransactionClient } from '@/features/global/types';

/** Units in the lots (quantity > 0, any state) of one variant at one branch. */
export async function sumVariantBranchLotsData(
  tx: PrismaTransactionClient,
  variantId: string,
  branchId: string,
): Promise<number> {
  const { _sum } = await tx.productBatch.aggregate({
    where: { variantId, branchId, quantity: { gt: 0 } },
    _sum: { quantity: true },
  });
  return _sum.quantity ?? 0;
}
