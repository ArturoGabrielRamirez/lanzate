import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { VARIANT_ARCHIVED_MOVEMENT_REASON } from '@/features/products/constants/stock-adjustment.constants';
import { archiveVariantsData } from '@/features/products/data/archive-variants.data';
import { clearVariantStockRowsData } from '@/features/products/data/clear-variant-stock-rows.data';
import { lockStoreBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data';

/**
 * Removes a variant from a product: archives it (soft-delete via `deletedAt`)
 * if it has history — an order line, a stock movement or a like — and hard-deletes it
 * if it doesn't. A like counts because likes keep counting after the variant is gone
 * (`ProductLike.variant` is `onDelete: Restrict`). `InventoryMovement.variant` is `onDelete: Cascade`, so a real
 * delete of a variant that was adjusted or transferred (but never sold) used
 * to wipe its stock history (sales-bajo-variant-hard-delete-history.md). The
 * initial stock of a new variant leaves no movement, so a variant created and
 * never touched is still really deleted. Throws if any order
 * referencing it is still in progress (`QUOTE`/`OPEN`) — a real delete would
 * always hit `OrderItem.variant`'s `onDelete: Restrict` regardless of order
 * status, so archiving only makes sense once nothing is still pending.
 *
 * Also throws `VARIANT_HAS_ACTIVE_BATCHES`, on both paths (delete and archive),
 * while any of its batches still has units, a supplier claim waiting for credit
 * (`holdStatus`) or a `PENDING` report. `ProductBatch.variant` is
 * `onDelete: SetNull`, so a hard delete used to leave those batches behind with
 * units and no variant — still in Expiry and its alerts, still counted as
 * active lots (blocking "turn off expiry tracking"), and impossible to sell.
 * An archived variant leaves them just as stuck. The merchant writes them off
 * first (Expiry → "Report batch" → entry error / total loss).
 *
 * On a hard delete the remaining batches (all at 0, nothing pending) are
 * deleted with the variant instead of being left orphaned. A variant with no
 * sales has no `BatchConsumption` rows (those need an order line of the
 * variant), so the `Restrict` on consumptions can't fire. On archive they stay,
 * still pointing at the archived variant.
 *
 * On archive its stock goes to 0: every stock row with units leaves a
 * MANUAL_ADJUSTMENT (`VARIANT_ARCHIVED`) and the rows go. An archived variant
 * isn't in the product, the POS or the store, so those units could never be
 * sold, yet they kept counting in the branch's stock (and, in an expiry
 * product, showed up as stock without a lot). Refunding or cancelling one of
 * its old sales doesn't put them back either (restockOrderInventoryData) —
 * see agent-os/audits/sales-bajo-archived-variant-stock.md. On a hard delete
 * the rows go in cascade with the variant. Archiving also frees its SKU
 * (archiveVariantsData): the original moves to `deletedSku`.
 *
 * Both paths take it out of the campaigns that picked it (`SaleEventVariant`):
 * the delete in cascade, the archive explicitly. Bundles (`BundleItem`, no
 * panel UI) lose it on a delete (cascade) and keep pointing at it on archive.
 *
 * Locks the variant row (`FOR UPDATE`) before reading anything: a batch being
 * created at the same moment takes `FOR KEY SHARE` on the variant through its
 * FK, so it either waits and then fails the FK (variant gone) or lands first
 * and is seen by the batch check below.
 *
 * Before the variant, every branch of its store (lockStoreBranchesForStockData,
 * the order every stock writer uses — sales-bajo-stock-lock-order.md): taking
 * its stock to 0 writes a movement per branch, whose FK asks for the branch;
 * with the variant and the stock rows already held, a transfer (branch
 * FOR UPDATE → variant) or a branch close at the same instant was a deadlock.
 * Inside the edit form's save the branches are already held (updateFullProductData).
 *
 * Shared by the edit wizard (`update-full-product.data.ts`, for variants the
 * merchant removed from the form) and the standalone "Eliminar" action
 * (`delete-variant.service.ts`) so the two entry points can't drift again —
 * see docs/product-edit-variants.md and
 * agent-os/audits/sales-bajo-variant-delete-orphan-lots.md.
 */
export async function archiveOrDeleteVariantData(
    tx: PrismaTransactionClient,
    variantId: string,
    actorUserId: string | null = null,
): Promise<'deleted' | 'archived'> {
    await lockStoreBranchesForStockData(tx, { variantId });
    await tx.$executeRaw(Prisma.sql`SELECT 1 FROM product_variants WHERE id = ${variantId} FOR UPDATE`);

    const pendingOrderItem = await tx.orderItem.findFirst({
        where: { variantId, order: { lifecycleStatus: { in: ['QUOTE', 'OPEN'] } } },
        select: { id: true },
    });
    if (pendingOrderItem) {
        throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_PENDING_ORDERS);
    }

    const blockingBatch = await tx.productBatch.findFirst({
        where: {
            variantId,
            OR: [
                { quantity: { gt: 0 } },
                { holdStatus: { not: null } },
                { adjustments: { some: { status: 'PENDING' } } },
            ],
        },
        select: { id: true },
    });
    if (blockingBatch) {
        throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_ACTIVE_BATCHES);
    }

    // History = a sale or a stock movement: a real delete would take its
    // movements in cascade (sales-bajo-variant-hard-delete-history.md)
    const anyOrderItem = await tx.orderItem.findFirst({
        where: { variantId },
        select: { id: true },
    });
    const anyMovement = anyOrderItem
        ? null
        : await tx.inventoryMovement.findFirst({ where: { variantId }, select: { id: true } });
    // A like is history too: the user's like, and the store's count, must outlive the variant
    const anyLike =
        anyOrderItem || anyMovement ? null : await tx.productLike.findFirst({ where: { variantId }, select: { id: true } });
    if (anyOrderItem || anyMovement || anyLike) {
        await clearVariantStockRowsData(tx, [variantId], actorUserId, VARIANT_ARCHIVED_MOVEMENT_REASON);
        await archiveVariantsData(tx, { variantIds: [variantId] });
        // Out of its promos, like the cascade of a real delete: an archived
        // variant left in a campaign made it impossible to edit (INVALID_TARGETS)
        await tx.saleEventVariant.deleteMany({ where: { variantId } });
        return 'archived';
    }

    await tx.productBatch.deleteMany({ where: { variantId } });
    await tx.productVariant.delete({ where: { id: variantId } });
    return 'deleted';
}
