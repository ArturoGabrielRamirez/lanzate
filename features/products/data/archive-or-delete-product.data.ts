import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { PRODUCT_DELETED_MOVEMENT_REASON } from '@/features/products/constants/stock-adjustment.constants';
import { archiveVariantsData } from '@/features/products/data/archive-variants.data';
import { clearVariantStockRowsData } from '@/features/products/data/clear-variant-stock-rows.data';

/**
 * "Eliminar producto": hard-deletes it if it was never sold, archives it
 * (`status = 'ARCHIVED'`) if it has order history (`OrderItem.product` is
 * `onDelete: Restrict`). The caller never sees the difference: both read as
 * "deleted".
 *
 * When it ends up archiving — sales-bajo-archived-variant-stock.md, decision 4:
 * - Throws `PRODUCT_DELETE_HAS_PENDING_ORDERS` while an order with one of its
 *   lines is still in progress (`QUOTE`/`OPEN`), and
 *   `PRODUCT_DELETE_HAS_ACTIVE_BATCHES` while any of its batches has units, a
 *   supplier claim waiting for credit or a `PENDING` report. Same rules as
 *   archiving a variant (archiveOrDeleteVariantData): zeroing the stock under
 *   an open order would leave it uncollectable, and under lots with units it
 *   would break "stock = SUM(lots)".
 * - Takes every variant's stock to 0, one MANUAL_ADJUSTMENT per row with
 *   units (reason `PRODUCT_DELETED`), and removes the rows: nobody can sell an
 *   archived product, so those units would otherwise keep counting in the
 *   branch's stock forever.
 * - Archives every variant too (`deletedAt`, SKU freed into `deletedSku`,
 *   archiveVariantsData) — once, here, not through archiveOrDeleteVariantData,
 *   so the stock gets a single PRODUCT_DELETED adjustment. With the variants
 *   archived, every archived-variant rule applies on its own: a cancel or
 *   refund doesn't restock them (it notes it on the order), and adjusting,
 *   transferring or reopening an order of them is rejected.
 * - Marks the product deleted (`deletedAt`) besides ARCHIVED: it disappears
 *   from every listing and filter of the panel and can't be reactivated. Its
 *   sales keep showing it through their snapshots.
 *
 * Only this path touches the stock. Archiving from the status selector or the
 * bulk "Archivar" is a reversible status change and keeps the stock.
 *
 * A product already deleted is not found (the caller checks ownership with
 * `deletedAt: null`).
 *
 * Locks the product's variant rows (`FOR UPDATE`, in id order) before reading
 * anything — same lock as archiveOrDeleteVariantData, so a batch, an
 * adjustment, a transfer or a refund at the same instant either lands first
 * (and is seen/counted) or waits.
 *
 * The hard delete keeps today's behavior: stock rows, batches and the stock
 * history go in cascade (the batches part is its own bajo in the audit).
 */
export async function archiveOrDeleteProductData(
    tx: PrismaTransactionClient,
    productId: string,
    actorUserId: string | null = null,
): Promise<'deleted' | 'archived'> {
    // The product row first (same as updateFullProductData), then its variants
    const [product] = await tx.$queryRaw<{ deleted_at: Date | null }[]>(Prisma.sql`
        SELECT deleted_at FROM products WHERE id = ${productId} FOR UPDATE
    `);
    if (!product || product.deleted_at) {
        throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    const variants = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM product_variants WHERE product_id = ${productId} ORDER BY id FOR UPDATE
    `);

    const anyOrderItem = await tx.orderItem.findFirst({
        where: { productId },
        select: { id: true },
    });
    if (!anyOrderItem) {
        await tx.product.delete({ where: { id: productId } });
        return 'deleted';
    }

    const pendingOrderItem = await tx.orderItem.findFirst({
        where: { productId, order: { lifecycleStatus: { in: ['QUOTE', 'OPEN'] } } },
        select: { id: true },
    });
    if (pendingOrderItem) {
        throw new Error(PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_PENDING_ORDERS);
    }

    const blockingBatch = await tx.productBatch.findFirst({
        where: {
            productId,
            OR: [
                { quantity: { gt: 0 } },
                { holdStatus: { not: null } },
                { adjustments: { some: { status: 'PENDING' } } },
            ],
        },
        select: { id: true },
    });
    if (blockingBatch) {
        throw new Error(PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_ACTIVE_BATCHES);
    }

    await clearVariantStockRowsData(tx, variants.map((v) => v.id), actorUserId, PRODUCT_DELETED_MOVEMENT_REASON);
    await archiveVariantsData(tx, { productId });
    await tx.product.update({ where: { id: productId }, data: { status: 'ARCHIVED', deletedAt: new Date() } });
    return 'archived';
}
