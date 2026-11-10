import { prisma } from '@/lib/prisma';

/**
 * Where a product has stock: the names of the open branches that hold units of any of its variants,
 * and how many open branches the store has. For telling, right after creating a product, which
 * branch received its stock.
 */
export async function getProductStockBranchesData(
  productId: string,
  storeId: string,
): Promise<{ storeBranchCount: number; branchNames: string[] }> {
  const [storeBranchCount, rows] = await Promise.all([
    prisma.branch.count({ where: { storeId, deletedAt: null } }),
    prisma.variantInventory.findMany({
      where: { variant: { productId }, quantity: { gt: 0 }, branch: { deletedAt: null } },
      select: { branch: { select: { name: true } } },
      distinct: ['branchId'],
    }),
  ]);

  return { storeBranchCount, branchNames: rows.map((row) => row.branch.name) };
}
