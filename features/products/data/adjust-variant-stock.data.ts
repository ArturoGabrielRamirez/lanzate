import { Prisma } from '@prisma/client';

import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { STOCK_ADJUSTMENT_TRANSACTION_OPTIONS } from '@/features/products/constants/stock-adjustment.constants';
import type { AdjustVariantStockDataInput, AppliedStockAdjustment } from '@/features/products/types/inventory.types';
import { stockAdjustmentError } from '@/features/products/utils/stock-adjustment-error';
import { sumActiveReservedQuantity } from '@/features/sales/data/sum-active-reserved-quantity.data';
import { prisma } from '@/lib/prisma';

/**
 * Adjust Variant Stock Data
 *
 * Sets a variant's stock at one or more branches ("Ajustar stock"), all or
 * nothing, in one transaction:
 * - Branch rows read FOR SHARE (same protocol as createOrderTransaction), so
 *   a branch can't be archived mid-adjustment; each must be active and of the store.
 * - Per branch, sorted by id (no deadlocks between two adjustments): the stock
 *   row is created at 0 when missing, then locked FOR UPDATE — a sale on the
 *   same row waits for this transaction and vice versa.
 * - The locked quantity must match what the user saw (`expectedQuantity`),
 *   otherwise something sold or came back meanwhile: nothing is applied.
 * - Lowering stock under what active storefront reservations hold is
 *   rejected — those orders couldn't be charged later.
 * - Writes the new quantity and one MANUAL_ADJUSTMENT movement with the
 *   delta, the reason and the note: history explains every unit.
 *
 * Products that track expiry and "Stock ilimitado" variants are rejected by
 * the caller (adjustVariantStockService) before getting here.
 */
export async function adjustVariantStockData({
  storeId,
  variantId,
  adjustments,
  reason,
  note,
  actorUserId,
}: AdjustVariantStockDataInput): Promise<AppliedStockAdjustment[]> {
  return prisma.$transaction(async (tx) => {
    const sorted = [...adjustments].sort((a, b) => a.branchId.localeCompare(b.branchId));
    const branchIds = sorted.map((a) => a.branchId);

    const branches = await tx.$queryRaw<{ id: string; name: string; storeId: string; deletedAt: Date | null }[]>(
      Prisma.sql`SELECT id, name, store_id AS "storeId", deleted_at AS "deletedAt" FROM branches WHERE id IN (${Prisma.join(branchIds)}) ORDER BY id FOR SHARE`
    );
    const branchById = new Map(branches.map((b) => [b.id, b]));
    for (const branchId of branchIds) {
      const branch = branchById.get(branchId);
      if (!branch || branch.deletedAt || branch.storeId !== storeId) {
        throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
      }
    }

    const applied: AppliedStockAdjustment[] = [];

    for (const adjustment of sorted) {
      const { branchId, expectedQuantity, newQuantity } = adjustment;
      const branchName = branchById.get(branchId)!.name;

      await tx.variantInventory.createMany({
        data: [{ variantId, branchId, quantity: 0, lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD }],
        skipDuplicates: true,
      });
      await tx.$executeRaw(
        Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${branchId} FOR UPDATE`
      );
      const { quantity: current } = await tx.variantInventory.findUniqueOrThrow({
        where: { variantId_branchId: { variantId, branchId } },
        select: { quantity: true },
      });

      if (expectedQuantity !== undefined && current !== (expectedQuantity ?? 0)) {
        throw stockAdjustmentError(PRODUCT_ERROR_MESSAGES.STOCK_ADJUSTMENT_CONFLICT, { branch: branchName, current });
      }

      // Only blocks lowering into reserved units — raising a drifted row that
      // was already under its reservations is always allowed
      if (newQuantity < current) {
        const reserved = await sumActiveReservedQuantity(tx, variantId, branchId);
        if (newQuantity < reserved) {
          throw stockAdjustmentError(PRODUCT_ERROR_MESSAGES.STOCK_BELOW_RESERVED, { branch: branchName, reserved });
        }
      }

      if (newQuantity === current) continue;

      await tx.variantInventory.update({
        where: { variantId_branchId: { variantId, branchId } },
        data: { quantity: newQuantity },
      });
      await tx.inventoryMovement.create({
        data: {
          variantId,
          branchId,
          type: 'MANUAL_ADJUSTMENT',
          quantityDelta: newQuantity - current,
          createdByUserId: actorUserId,
          metadata: { reason, note: note || null, previousQuantity: current, newQuantity },
        },
      });
      applied.push({ branchId, previousQuantity: current, newQuantity });
    }

    return applied;
  }, STOCK_ADJUSTMENT_TRANSACTION_OPTIONS);
}
