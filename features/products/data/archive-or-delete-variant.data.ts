import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';

/**
 * Removes a variant from a product: archives it (soft-delete via `deletedAt`)
 * if it has order history, hard-deletes it if it doesn't. Throws if any order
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
 * Locks the variant row (`FOR UPDATE`) before reading anything: a batch being
 * created at the same moment takes `FOR KEY SHARE` on the variant through its
 * FK, so it either waits and then fails the FK (variant gone) or lands first
 * and is seen by the batch check below.
 *
 * Shared by the edit wizard (`update-full-product.data.ts`, for variants the
 * merchant removed from the form) and the standalone "Eliminar" action
 * (`delete-variant.service.ts`) so the two entry points can't drift again —
 * see docs/product-edit-variants.md and
 * agent-os/audits/sales-bajo-variant-delete-orphan-lots.md.
 */
export async function archiveOrDeleteVariantData(
    tx: PrismaTransactionClient,
    variantId: string
): Promise<'deleted' | 'archived'> {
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

    const anyOrderItem = await tx.orderItem.findFirst({
        where: { variantId },
        select: { id: true },
    });
    if (anyOrderItem) {
        await tx.productVariant.update({
            where: { id: variantId },
            data: { deletedAt: new Date() },
        });
        return 'archived';
    }

    await tx.productBatch.deleteMany({ where: { variantId } });
    await tx.productVariant.delete({ where: { id: variantId } });
    return 'deleted';
}
