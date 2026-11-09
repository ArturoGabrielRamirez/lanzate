/**
 * Get Inventory Adjust Context Data Function
 *
 * Reads what a stock adjustment has to check before it writes: the store of the branch and of
 * the variant, and whether the variant counts its stock or leaves it to the batches.
 */

import type { InventoryAdjustContext } from '@/features/products/types/adjust-inventory.types';
import { prisma } from '@/lib/prisma';

export async function getInventoryAdjustContextData(variantId: string, branchId: string): Promise<InventoryAdjustContext> {
  const [branch, variant] = await Promise.all([
    prisma.branch.findFirst({
      where: { id: branchId, deletedAt: null },
      select: { storeId: true },
    }),
    prisma.productVariant.findFirst({
      where: { id: variantId },
      select: {
        trackInventory: true,
        deletedAt: true,
        product: { select: { trackInventory: true, tracksExpiry: true, storeId: true } },
      },
    }),
  ]);

  return { branch, variant };
}
