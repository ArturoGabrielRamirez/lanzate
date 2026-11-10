import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * Takes these variants' stock to 0 and removes their stock rows. Every row
 * that held units leaves a MANUAL_ADJUSTMENT taking it to 0, with `reason`,
 * so the stock history says where those units went. Two reasons today:
 * - `UNLIMITED_STOCK`: the variant switched to "Stock ilimitado"
 *   (updateFullProductData, sales-bajo-restock-untracked.md);
 * - `VARIANT_ARCHIVED`: the variant was archived because it has sales
 *   (archiveOrDeleteVariantData, sales-bajo-archived-variant-stock.md) — an
 *   archived variant can't be sold, so its units would stay stuck forever.
 *
 * The rows are locked first, in (variant_id, branch_id) order like every other
 * stock writer: a sale or a refund at the same instant is either counted in
 * the adjustment or waits and finds no row.
 *
 * The caller must have locked the store's branches before the variants
 * (lockStoreBranchesForStockData — archiveOrDeleteVariantData,
 * archiveOrDeleteProductData, updateFullProductData): the movements written
 * here ask for each branch through their FK, and asking for it with the stock
 * rows held deadlocks against a transfer or a branch close
 * (sales-bajo-stock-lock-order.md).
 */
export async function clearVariantStockRowsData(
    tx: PrismaTransactionClient,
    variantIds: string[],
    actorUserId: string | null,
    reason: string,
): Promise<void> {
    if (variantIds.length === 0) return;

    const rows = await tx.$queryRaw<{ variant_id: string; branch_id: string; quantity: number }[]>(Prisma.sql`
        SELECT variant_id, branch_id, quantity
        FROM variant_inventory
        WHERE variant_id IN (${Prisma.join(variantIds)})
        ORDER BY variant_id, branch_id
        FOR UPDATE
    `);

    const withUnits = rows.filter((row) => Number(row.quantity) !== 0);
    if (withUnits.length > 0) {
        await tx.inventoryMovement.createMany({
            data: withUnits.map((row) => ({
                variantId: row.variant_id,
                branchId: row.branch_id,
                type: 'MANUAL_ADJUSTMENT' as const,
                quantityDelta: -Number(row.quantity),
                createdByUserId: actorUserId,
                metadata: { reason, previousQuantity: Number(row.quantity), newQuantity: 0 },
            })),
        });
    }
    await tx.variantInventory.deleteMany({ where: { variantId: { in: variantIds } } });
}
