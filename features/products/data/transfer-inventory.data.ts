"use server"

import { Prisma } from "@prisma/client";

import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from "@/features/global/types";
import { assertReservationsCoveredData } from "@/features/product-expiry/data/assert-reservations-covered.data";
import { NOT_UNDER_REVIEW_WHERE } from "@/features/product-expiry/utils/lot-under-review";
import { compareBatchesForConsumption } from "@/features/product-expiry/utils/plan-batch-movements";
import { LOW_STOCK_DEFAULT_THRESHOLD } from "@/features/products/constants";
import { PRODUCT_ERROR_MESSAGES } from "@/features/products/constants/messages";
import type { TransferInventoryDataInput, TransferInventoryWithBatchesDataInput } from "@/features/products/types/inventory.types";
import { applyVariantInventoryDeltasData } from "@/features/sales/data/apply-variant-inventory-deltas.data";
import { lockBranchesForUpdate } from "@/features/stores/data/lock-branches-for-update.data";
import { prisma } from "@/lib/prisma";

/**
 * Locks both branch rows (sorted order, via lockBranchesForUpdate) and
 * re-checks neither is archived — closes docs/inventory-branch-transfer.md
 * hallazgo 5: without this, a branch could be archived (deletedAt set) in
 * the window between transferInventoryService's pre-transaction read and
 * this transaction's write, and the transfer would still land real stock on
 * an already-archived branch.
 *
 * Must be the first thing done inside the transfer transaction, before any
 * variant_inventory/ProductBatch read, so the re-check actually sees a
 * committed concurrent archive instead of racing past it.
 */
async function lockAndValidateBranches(
  tx: PrismaTransactionClient,
  sourceBranchId: string,
  destinationBranchId: string
): Promise<void> {
  await lockBranchesForUpdate(tx, [sourceBranchId, destinationBranchId]);

  const branches = await tx.branch.findMany({
    where: { id: { in: [sourceBranchId, destinationBranchId] } },
    select: { id: true, deletedAt: true },
  });

  if (branches.length < 2 || branches.some((b) => b.deletedAt !== null)) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }
}

/**
 * Re-checks, inside the transaction, that the variant isn't archived, and
 * holds it (FOR KEY SHARE) so an archive at the same instant waits for the
 * transfer and then takes both branches' units to 0 with its own adjustment
 * (sales-bajo-archived-variant-stock.md). Taken before the stock rows, the
 * same variant → stock order the archive uses. Doesn't block edits or sales.
 */
async function lockLiveVariant(tx: PrismaTransactionClient, variantId: string): Promise<void> {
  const live = await tx.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT id FROM product_variants WHERE id = ${variantId} AND deleted_at IS NULL FOR KEY SHARE`
  );
  if (live.length === 0) {
    throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_ARCHIVED);
  }
}

/**
 * Locks the two variant_inventory rows involved in the transfer, FOR UPDATE,
 * always in branchId-sorted order — never in source/destination order — so
 * two concurrent transfers of the same variant between the same pair of
 * branches (in opposite directions) can't lock them in opposite order and
 * deadlock. Same pattern as add-order-payment.data.ts/
 * deduct-order-stock.data.ts for variant_inventory, and
 * lock-branches-for-update.data.ts for branches.
 *
 * Caller must re-read quantity AFTER this resolves, inside the same
 * transaction — the lock is only useful if the read that decides
 * "is there enough stock" happens after it, not before.
 */
async function lockVariantInventoryRows(
  tx: PrismaTransactionClient,
  variantId: string,
  sourceBranchId: string,
  destinationBranchId: string
): Promise<void> {
  const [first, second] = [sourceBranchId, destinationBranchId].sort();
  await tx.$executeRaw(
    Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${first} FOR UPDATE`
  );
  await tx.$executeRaw(
    Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${second} FOR UPDATE`
  );
}

/**
 * Creates the pair of InventoryMovement rows for a branch-to-branch
 * transfer — one per branch, same variant, opposite sign, both tagged
 * TRANSFER. A transfer is inherently two-sided (stock leaves one branch and
 * lands on another), unlike SALE_DEDUCT/CANCEL_RESTOCK/RETURN_RESTOCK which
 * only ever touch one branch per movement — so a single row can't represent
 * it without losing which branch gained vs. lost the quantity.
 *
 * Closes docs/inventory-branch-transfer.md hallazgo 4: before this, the
 * only trace of a transfer was the ActivityLog fireLog(INVENTORY_UPDATED) in
 * transfer-inventory.action.ts — a general audit log, not an itemized
 * inventory ledger. Both rows carry the same metadata shape already used by
 * that fireLog ({ sourceBranchId, destinationBranchId }) so the two records
 * cross-reference cleanly.
 *
 * Must run inside the same transaction as the quantity update it documents
 * — same reasoning as every other InventoryMovement write in the app
 * (add-order-payment.data.ts, deduct-order-stock.data.ts,
 * restock-order-inventory.data.ts): the movement row and the stock change it
 * describes must commit or roll back together.
 *
 * Exported so branch-archival transfers (transfer-branch-inventory.data.ts,
 * docs/inventory-branch-archive.md hallazgo 4) can reuse the exact same
 * pattern instead of duplicating it — a branch-to-branch stock move is a
 * branch-to-branch stock move regardless of whether it was triggered by the
 * day-to-day transfer flow or by archiving a branch.
 */
export async function createTransferMovements(
  tx: PrismaTransactionClient,
  params: {
    variantId: string;
    sourceBranchId: string;
    destinationBranchId: string;
    quantity: number;
    createdByUserId: string | null;
  }
): Promise<void> {
  const { variantId, sourceBranchId, destinationBranchId, quantity, createdByUserId } = params;
  const metadata = { sourceBranchId, destinationBranchId };

  await tx.inventoryMovement.create({
    data: {
      variantId,
      branchId: sourceBranchId,
      type: 'TRANSFER',
      quantityDelta: -quantity,
      createdByUserId,
      metadata,
    },
  });

  await tx.inventoryMovement.create({
    data: {
      variantId,
      branchId: destinationBranchId,
      type: 'TRANSFER',
      quantityDelta: quantity,
      createdByUserId,
      metadata,
    },
  });
}

/**
 * Transfer inventory between branches using an atomic transaction.
 * Units apartadas by online orders or POS señas never leave the source (A8).
 *
 * Takes a branch lock (re-validating neither is archived) and a
 * variant_inventory row lock (re-validating available quantity) before
 * writing — see lockAndValidateBranches/lockVariantInventoryRows. Without
 * these, two concurrent transfers reading "enough stock?" before either
 * writes could both pass and leave the source branch negative
 * (docs/inventory-branch-transfer.md hallazgo 1).
 *
 * @param input - Transfer parameters (variantId, sourceBranchId, destinationBranchId, quantity, createdByUserId)
 * @returns Object containing updated source and destination inventory records
 */
export async function transferInventoryData(input: TransferInventoryDataInput) {
  const { variantId, sourceBranchId, destinationBranchId, quantity, createdByUserId } = input;

  return await prisma.$transaction(async (tx) => {
    await lockAndValidateBranches(tx, sourceBranchId, destinationBranchId);
    await lockLiveVariant(tx, variantId);
    await lockVariantInventoryRows(tx, variantId, sourceBranchId, destinationBranchId);

    const currentSource = await tx.variantInventory.findUnique({
      where: { variantId_branchId: { variantId, branchId: sourceBranchId } },
      select: { quantity: true },
    });

    if (!currentSource || currentSource.quantity < quantity) {
      throw new Error(PRODUCT_ERROR_MESSAGES.INSUFFICIENT_STOCK);
    }

    // Units apartadas at the source don't move (A8)
    await assertReservationsCoveredData(tx, {
      variantId,
      branchId: sourceBranchId,
      stock: currentSource.quantity,
      stockDelta: -quantity,
      tracksExpiry: false,
    });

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

    await createTransferMovements(tx, {
      variantId,
      sourceBranchId,
      destinationBranchId,
      quantity,
      createdByUserId,
    });

    return {
      source: sourceInventory,
      destination: destinationInventory,
    };
  }, STOCK_TRANSACTION_OPTIONS);
}

/**
 * Transfer inventory between branches for a variant whose product has
 * `tracksExpiry: true`. Unlike transferInventoryData, this moves the
 * physical lots (ProductBatch) backing the quantity — not just the
 * VariantInventory counter — so expiry alerts/FIFO deduction keep working
 * at the destination branch instead of going dark (docs/branch-delete.md
 * #96).
 *
 * Lots are consumed in compareBatchesForConsumption order — oldest expiry
 * first, then received first (same rule as POS deduction, see
 * plan-batch-movements.ts), so the result is deterministic and
 * matches what the owner already expects from expiry tracking elsewhere.
 * Each lot consumed creates its own ProductBatch row at the destination
 * carrying over batchCode/expiryDate/receivedAt — rows are never merged
 * with an existing destination lot, same precedent as
 * transferBranchProductBatchesData (branch archival transfer).
 *
 * VariantInventory on both branches moves by the units transferred, like the
 * lots (A10) — it used to be reset to SUM(ProductBatch.quantity), which erased
 * any gap between stock and lots that was already there. The source must
 * also have that stock, not only the lots.
 */
export async function transferInventoryWithBatchesData(
  input: TransferInventoryWithBatchesDataInput
) {
  const { variantId, sourceBranchId, destinationBranchId, quantity, productId, storeId, createdByUserId } = input;

  return await prisma.$transaction(async (tx) => {
    // Same lock + re-validate pair as transferInventoryData — this path
    // used to read/write ProductBatch with no lock at all, inheriting the
    // exact same race (docs/inventory-branch-transfer.md hallazgo 1, note
    // under the fix). Locking variant_inventory (not ProductBatch rows
    // directly) mirrors the precedent in deduct-order-stock.data.ts:
    // deductBatchInventoryFifo there also relies on the caller's
    // variant_inventory lock to serialize concurrent batch consumption
    // instead of taking its own lock on ProductBatch.
    await lockAndValidateBranches(tx, sourceBranchId, destinationBranchId);
    await lockLiveVariant(tx, variantId);
    await lockVariantInventoryRows(tx, variantId, sourceBranchId, destinationBranchId);

    const activeBatches = await tx.productBatch.findMany({
      where: {
        variantId,
        branchId: sourceBranchId,
        quantity: { gt: 0 },
        holdStatus: null,
        // A lot under review stays where it is (bloque 4, M13)
        ...NOT_UNDER_REVIEW_WHERE,
      },
    });
    // Same lot order as a sale: expiry, then received first (bajo de lotes)
    activeBatches.sort(compareBatchesForConsumption);

    const totalAvailable = activeBatches.reduce((sum, batch) => sum + batch.quantity, 0);
    const sourceStock = await tx.variantInventory.findUnique({
      where: { variantId_branchId: { variantId, branchId: sourceBranchId } },
      select: { quantity: true },
    });

    if (totalAvailable < quantity || (sourceStock?.quantity ?? 0) < quantity) {
      throw new Error(PRODUCT_ERROR_MESSAGES.INSUFFICIENT_STOCK);
    }

    // Units apartadas at the source don't move (A8)
    await assertReservationsCoveredData(tx, {
      variantId,
      branchId: sourceBranchId,
      stock: sourceStock?.quantity ?? 0,
      stockDelta: -quantity,
      tracksExpiry: true,
    });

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

    // Stock follows the lots that moved, by that difference (A10)
    await tx.variantInventory.createMany({
      data: [{ variantId, branchId: destinationBranchId, quantity: 0, lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD }],
      skipDuplicates: true,
    });
    await applyVariantInventoryDeltasData(tx, [
      { variantId, branchId: sourceBranchId, delta: -quantity },
      { variantId, branchId: destinationBranchId, delta: quantity },
    ]);

    const [sourceInventory, destinationInventory] = await Promise.all([
      tx.variantInventory.findUniqueOrThrow({ where: { variantId_branchId: { variantId, branchId: sourceBranchId } } }),
      tx.variantInventory.findUniqueOrThrow({ where: { variantId_branchId: { variantId, branchId: destinationBranchId } } }),
    ]);

    await createTransferMovements(tx, {
      variantId,
      sourceBranchId,
      destinationBranchId,
      quantity,
      createdByUserId,
    });

    return {
      source: sourceInventory,
      destination: destinationInventory,
    };
  }, STOCK_TRANSACTION_OPTIONS);
}
