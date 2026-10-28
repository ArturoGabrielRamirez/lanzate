import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';

import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * Removes a variant from a product: archives it (soft-delete via `deletedAt`)
 * if it has order history, hard-deletes it if it doesn't. Throws if any order
 * referencing it is still in progress (`QUOTE`/`OPEN`) — a real delete would
 * always hit `OrderItem.variant`'s `onDelete: Restrict` regardless of order
 * status, so archiving only makes sense once nothing is still pending.
 *
 * Shared by the edit wizard (`update-full-product.data.ts`, for variants the
 * merchant removed from the form) and the standalone "Eliminar" action
 * (`delete-variant.service.ts`) so the two entry points can't drift again —
 * see docs/product-edit-variants.md.
 */
export async function archiveOrDeleteVariantData(
    tx: PrismaTransactionClient,
    variantId: string
): Promise<'deleted' | 'archived'> {
    const pendingOrderItem = await tx.orderItem.findFirst({
        where: { variantId, order: { lifecycleStatus: { in: ['QUOTE', 'OPEN'] } } },
        select: { id: true },
    });
    if (pendingOrderItem) {
        throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_PENDING_ORDERS);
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

    await tx.productVariant.delete({ where: { id: variantId } });
    return 'deleted';
}
