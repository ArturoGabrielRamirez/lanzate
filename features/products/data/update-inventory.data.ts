import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import type { UpdateInventoryInput } from '@/features/products/types';
import { prisma } from '@/lib/prisma';

/**
 * Pure Prisma query to upsert inventory
 *
 * When the caller passes `expectedUpdatedAt` (the row's `updatedAt` as read
 * before showing the edit form), the write only applies if that timestamp
 * still matches in the DB — optimistic locking so two concurrent adjustments
 * on the same variant+branch surface a conflict instead of silently letting
 * the last write win (docs/inventory-stock-write.md hallazgo 8). Callers
 * that don't pass it keep today's plain upsert behavior.
 *
 * @param data - Inventory update data
 * @returns Updated VariantInventory
 */
export async function updateInventoryData(data: UpdateInventoryInput) {
  if (data.expectedUpdatedAt) {
    const { count } = await prisma.variantInventory.updateMany({
      where: {
        variantId: data.variantId,
        branchId: data.branchId,
        updatedAt: data.expectedUpdatedAt,
      },
      data: {
        quantity: data.quantity,
        lowStockThreshold: data.lowStockThreshold,
      },
    });

    if (count === 0) {
      const current = await prisma.variantInventory.findUnique({
        where: {
          variantId_branchId: {
            variantId: data.variantId,
            branchId: data.branchId,
          },
        },
      });

      throw new Error(
        current
          ? PRODUCT_ERROR_MESSAGES.INVENTORY_CONFLICT
          : PRODUCT_ERROR_MESSAGES.INVENTORY_NOT_FOUND
      );
    }

    return await prisma.variantInventory.findUniqueOrThrow({
      where: {
        variantId_branchId: {
          variantId: data.variantId,
          branchId: data.branchId,
        },
      },
      include: {
        variant: true,
        branch: true,
      },
    });
  }

  return await prisma.variantInventory.upsert({
    where: {
      variantId_branchId: {
        variantId: data.variantId,
        branchId: data.branchId,
      },
    },
    update: {
      quantity: data.quantity,
      lowStockThreshold: data.lowStockThreshold,
    },
    create: {
      variantId: data.variantId,
      branchId: data.branchId,
      quantity: data.quantity,
      lowStockThreshold: data.lowStockThreshold,
    },
    include: {
      variant: true,
      branch: true,
    },
  });
}
