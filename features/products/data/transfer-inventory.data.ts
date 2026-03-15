"use server"

import type { TransferInventoryDataInput } from "@/features/products/types/inventory.types";
import { prisma } from "@/lib/prisma";

/**
 * Transfer inventory between branches using an atomic transaction.
 * This function is pure data layer - no validations, just DB operations.
 *
 * @param input - Transfer parameters (variantId, sourceBranchId, destinationBranchId, quantity)
 * @returns Object containing updated source and destination inventory records
 */
export async function transferInventoryData(input: TransferInventoryDataInput) {
  const { variantId, sourceBranchId, destinationBranchId, quantity } = input;

  return await prisma.$transaction(async (tx) => {
    // 1. Decrement stock from source branch
    const sourceInventory = await tx.variantInventory.update({
      where: {
        variantId_branchId: {
          variantId,
          branchId: sourceBranchId,
        },
      },
      data: {
        quantity: {
          decrement: quantity,
        },
      },
      include: {
        variant: true,
        branch: true,
      },
    });

    // 2. Increment or create stock in destination branch
    const destinationInventory = await tx.variantInventory.upsert({
      where: {
        variantId_branchId: {
          variantId,
          branchId: destinationBranchId,
        },
      },
      update: {
        quantity: {
          increment: quantity,
        },
      },
      create: {
        variantId,
        branchId: destinationBranchId,
        quantity,
        lowStockThreshold: 10, // Default threshold
      },
      include: {
        variant: true,
        branch: true,
      },
    });

    return {
      source: sourceInventory,
      destination: destinationInventory,
    };
  });
}
