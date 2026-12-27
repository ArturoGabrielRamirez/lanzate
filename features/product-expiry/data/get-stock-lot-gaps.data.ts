/**
 * Get Stock Lot Gaps Data
 *
 * Every variant × branch where stock and its lots don't match: stock ≠
 * SUM(lots with quantity > 0). `stock > lots` is stock without a lot (sales
 * take it as good units, M9); `stock < lots` is lots holding units the stock
 * no longer has. Since A10 lot changes move stock by their difference, so a
 * gap stays as it is until someone fixes it — this is what shows it
 * (Vencimientos, variant detail) and what blocks turning expiry tracking on
 * (hasUndeclaredStockData). The initial lots of the activation with lots are
 * sized from these same gaps (validateInitialLots).
 *
 * Scoped by products or by one variant; the caller checks the store.
 */

import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';
import type { StockLotGap } from '@/features/product-expiry/types';
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key';

export async function getStockLotGapsData(
  scope: { productIds: string[] } | { variantId: string },
  tx?: PrismaTransactionClient,
): Promise<StockLotGap[]> {
  const client = tx ?? prisma;
  const variantWhere = 'variantId' in scope ? { id: scope.variantId } : { productId: { in: scope.productIds } };
  if ('productIds' in scope && scope.productIds.length === 0) return [];

  const [stockRows, lots] = await Promise.all([
    client.variantInventory.findMany({
      where: { quantity: { not: 0 }, variant: variantWhere },
      select: { variantId: true, branchId: true, quantity: true, variant: { select: { productId: true } } },
    }),
    client.productBatch.groupBy({
      by: ['productId', 'variantId', 'branchId'],
      where: {
        quantity: { gt: 0 },
        ...('variantId' in scope ? { variantId: scope.variantId } : { productId: { in: scope.productIds }, variantId: { not: null } }),
      },
      _sum: { quantity: true },
    }),
  ]);

  const byKey = new Map<string, Omit<StockLotGap, 'branchName'>>();
  for (const row of stockRows) {
    byKey.set(variantBranchKey(row.variantId, row.branchId), {
      productId: row.variant.productId,
      variantId: row.variantId,
      branchId: row.branchId,
      stock: row.quantity,
      lots: 0,
    });
  }
  for (const lot of lots) {
    if (!lot.variantId) continue;
    const key = variantBranchKey(lot.variantId, lot.branchId);
    const entry = byKey.get(key) ?? { productId: lot.productId, variantId: lot.variantId, branchId: lot.branchId, stock: 0, lots: 0 };
    entry.lots = lot._sum.quantity ?? 0;
    byKey.set(key, entry);
  }

  const gaps = [...byKey.values()].filter((entry) => entry.stock !== entry.lots);
  if (gaps.length === 0) return [];

  const branches = await client.branch.findMany({
    where: { id: { in: [...new Set(gaps.map((gap) => gap.branchId))] } },
    select: { id: true, name: true },
  });
  const nameById = new Map(branches.map((branch) => [branch.id, branch.name]));
  return gaps.map((gap) => ({ ...gap, branchName: nameById.get(gap.branchId) ?? '' }));
}
