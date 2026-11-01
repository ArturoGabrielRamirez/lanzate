/**
 * Adjust Inventory Data Function
 *
 * Adds or takes out units of a variant in a branch, in one transaction: it changes the stock and
 * writes the inventory movement with the difference. Taking out more than there is fails and
 * changes nothing. The checks (permission, store, tracking) are the service's.
 */

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import type { AdjustInventoryDataInput, AdjustInventoryResult } from '@/features/products/types/adjust-inventory.types';
import { prisma } from '@/lib/prisma';

export async function adjustInventoryData({ variantId, branchId, delta, userId, reason }: AdjustInventoryDataInput): Promise<AdjustInventoryResult> {
  return prisma.$transaction(async (tx) => {
    if (delta < 0) {
      // One statement: it only applies if there are enough units, so two people taking out at the
      // same time cannot leave the stock below zero
      const { count } = await tx.variantInventory.updateMany({
        where: { variantId, branchId, quantity: { gte: -delta } },
        data: { quantity: { decrement: -delta } },
      });
      if (count === 0) throw new Error(PRODUCT_ERROR_MESSAGES.ADJUST_INSUFFICIENT_STOCK);
    } else {
      await tx.variantInventory.upsert({
        where: { variantId_branchId: { variantId, branchId } },
        create: { variantId, branchId, quantity: delta },
        update: { quantity: { increment: delta } },
      });
    }

    await tx.inventoryMovement.create({
      data: {
        variantId,
        branchId,
        type: 'MANUAL_ADJUSTMENT',
        quantityDelta: delta,
        createdByUserId: userId,
        metadata: reason ? { reason } : undefined,
      },
    });

    const { quantity } = await tx.variantInventory.findUniqueOrThrow({
      where: { variantId_branchId: { variantId, branchId } },
      select: { quantity: true },
    });

    return { quantity };
  });
}
