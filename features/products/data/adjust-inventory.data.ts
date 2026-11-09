/**
 * Adjust Inventory Data Function
 *
 * Adds or takes out units of a variant in a branch, in one transaction: it changes the stock and
 * writes the inventory movement with the difference and the reason. The checks (permission,
 * store, tracking) are the service's.
 *
 * Locks in the order every stock writer uses (sales-bajo-stock-lock-order.md): the branch
 * FOR KEY SHARE first, so a transfer or a branch close at the same instant goes first or waits
 * (it used to hold the stock row and ask for the branch when writing the movement: deadlock),
 * then the variant, then the stock row. Under that lock the branch is read again: closed since the
 * service checked it → BRANCH_NOT_FOUND, the same message (sales-bajo-sale-branch-locks.md).
 *
 * The variant is re-checked inside the transaction (FOR KEY SHARE, before the stock row): an
 * archive at the same instant either commits first and the adjustment fails, or waits for it and
 * then takes these units to 0 with its own adjustment (sales-bajo-archived-variant-stock.md).
 *
 * Taking units out: the row is locked first, so two people adjusting the same row at once never
 * see a stale quantity. Taking out more than there is fails and changes nothing. Taking out below
 * what active storefront reservations hold also fails — those orders couldn't be charged later
 * (same rule as the product form's old multi-branch dialog, sales-full-audit-2026-10-28.md C5).
 */

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import type { AdjustInventoryDataInput, AdjustInventoryResult } from '@/features/products/types/adjust-inventory.types';
import { sumActiveReservedQuantity } from '@/features/sales/data/sum-active-reserved-quantity.data';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

export async function adjustInventoryData({ variantId, branchId, delta, userId, reason, note }: AdjustInventoryDataInput): Promise<AdjustInventoryResult> {
  return prisma.$transaction(async (tx) => {
    // The service found the branch open outside; a close that committed since would leave
    // the units where nobody sees or sells them
    if (!(await lockOpenBranchForStockData(tx, branchId))) throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
    const live = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM product_variants WHERE id = ${variantId} AND deleted_at IS NULL FOR KEY SHARE`;
    if (live.length === 0) throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_ARCHIVED);

    await tx.variantInventory.createMany({
      data: [{ variantId, branchId, quantity: 0 }],
      skipDuplicates: true,
    });
    await tx.$executeRaw`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${branchId} FOR UPDATE`;
    const { quantity: current } = await tx.variantInventory.findUniqueOrThrow({
      where: { variantId_branchId: { variantId, branchId } },
      select: { quantity: true },
    });

    const newQuantity = current + delta;

    if (delta < 0) {
      if (newQuantity < 0) throw new Error(PRODUCT_ERROR_MESSAGES.ADJUST_INSUFFICIENT_STOCK);

      const reserved = await sumActiveReservedQuantity(tx, variantId, branchId);
      if (newQuantity < reserved) {
        throw Object.assign(new Error(PRODUCT_ERROR_MESSAGES.STOCK_BELOW_RESERVED), { messageValues: { reserved } });
      }
    }

    await tx.variantInventory.update({
      where: { variantId_branchId: { variantId, branchId } },
      data: { quantity: newQuantity },
    });

    await tx.inventoryMovement.create({
      data: {
        variantId,
        branchId,
        type: 'MANUAL_ADJUSTMENT',
        quantityDelta: delta,
        createdByUserId: userId,
        metadata: { reason, note: note || null, previousQuantity: current, newQuantity },
      },
    });

    return { quantity: newQuantity };
  });
}
