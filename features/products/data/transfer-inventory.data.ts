"use server"

import { LOW_STOCK_DEFAULT_THRESHOLD } from "@/features/products/constants";
import { PRODUCT_ERROR_MESSAGES } from "@/features/products/constants/messages";
import type { TransferInventoryDataInput, TransferInventoryWithBatchesDataInput } from "@/features/products/types/inventory.types";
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
        lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD,
      },
    });

    return {
      source: sourceInventory,
      destination: destinationInventory,
    };
  });
}

/**
 * Transfer inventory between branches for a variant whose product has
 * `tracksExpiry: true`. Unlike transferInventoryData, this moves the
 * physical lots (ProductBatch) backing the quantity — not just the
 * VariantInventory counter — so expiry alerts/FIFO deduction keep working
 * at the destination branch instead of going dark (docs/branch-delete.md
 * #96).
 *
 * Lots are consumed oldest-expiry-first (same FIFO rule as POS deduction,
 * see deduct-batch-inventory-fifo.ts), so the result is deterministic and
 * matches what the owner already expects from expiry tracking elsewhere.
 * Each lot consumed creates its own ProductBatch row at the destination
 * carrying over batchCode/expiryDate/receivedAt — rows are never merged
 * with an existing destination lot, same precedent as
 * transferBranchProductBatchesData (branch archival transfer).
 *
 * VariantInventory on both branches is resynced from
 * SUM(ProductBatch.quantity) at the end, the same formula createBatchService
 * already uses, instead of being decremented/incremented by hand — so there
 * is a single source of truth for that invariant instead of two.
 */
export async function transferInventoryWithBatchesData(
  input: TransferInventoryWithBatchesDataInput
) {
  const { variantId, sourceBranchId, destinationBranchId, quantity, productId, storeId } = input;

  return await prisma.$transaction(async (tx) => {
    const activeBatches = await tx.productBatch.findMany({
      where: {
        variantId,
        branchId: sourceBranchId,
        quantity: { gt: 0 },
        holdStatus: null,
      },
      orderBy: { expiryDate: 'asc' },
    });

    const totalAvailable = activeBatches.reduce((sum, batch) => sum + batch.quantity, 0);

    if (totalAvailable < quantity) {
      throw new Error(PRODUCT_ERROR_MESSAGES.INSUFFICIENT_STOCK);
    }

    let remaining = quantity;

    for (const batch of activeBatches) {
      if (remaining <= 0) break;

      const moved = Math.min(batch.quantity, remaining);

      await tx.productBatch.update({
        where: { id: batch.id },
        data: { quantity: batch.quantity - moved },
      });

      await tx.productBatch.create({
        data: {
          storeId,
          productId,
          variantId,
          branchId: destinationBranchId,
          batchCode: batch.batchCode,
          quantity: moved,
          expiryDate: batch.expiryDate,
          receivedAt: batch.receivedAt,
        },
      });

      remaining -= moved;
    }

    const [sourceSum, destinationSum] = await Promise.all([
      tx.productBatch.aggregate({
        where: { variantId, branchId: sourceBranchId, quantity: { gt: 0 } },
        _sum: { quantity: true },
      }),
      tx.productBatch.aggregate({
        where: { variantId, branchId: destinationBranchId, quantity: { gt: 0 } },
        _sum: { quantity: true },
      }),
    ]);

    const [sourceInventory, destinationInventory] = await Promise.all([
      tx.variantInventory.upsert({
        where: { variantId_branchId: { variantId, branchId: sourceBranchId } },
        update: { quantity: sourceSum._sum.quantity ?? 0 },
        create: {
          variantId,
          branchId: sourceBranchId,
          quantity: sourceSum._sum.quantity ?? 0,
          lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD,
        },
      }),
      tx.variantInventory.upsert({
        where: { variantId_branchId: { variantId, branchId: destinationBranchId } },
        update: { quantity: destinationSum._sum.quantity ?? 0 },
        create: {
          variantId,
          branchId: destinationBranchId,
          quantity: destinationSum._sum.quantity ?? 0,
          lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD,
        },
      }),
    ]);

    return {
      source: sourceInventory,
      destination: destinationInventory,
    };
  });
}
