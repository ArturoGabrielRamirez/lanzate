import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { PRODUCT_DELETED_MOVEMENT_REASON } from '@/features/products/constants/stock-adjustment.constants';
import { archiveVariantsData } from '@/features/products/data/archive-variants.data';
import { clearVariantStockRowsData } from '@/features/products/data/clear-variant-stock-rows.data';
import { lockStoreBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data';

/**
 * "Eliminar producto": hard-deletes it if it has no history, archives it
 * (`status = 'ARCHIVED'`) if it has: an order line (`OrderItem.product` is
 * `onDelete: Restrict`), a stock movement on any of its variants (a real
 * delete would wipe them in cascade — sales-bajo-variant-hard-delete-history.md)
 * or a like (`ProductLike.product` is `onDelete: Restrict`: likes keep counting
 * after the product is gone, so a liked product is archived, never deleted).
 * The caller never sees the difference: both read as "deleted".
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
 * - Takes it out of every campaign: its `SaleEventProduct` and the
 *   `SaleEventVariant` of its variants (a real delete does it in cascade).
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
 * Before the product, every branch of its store (lockStoreBranchesForStockData,
 * the order every stock writer uses — sales-bajo-stock-lock-order.md): taking
 * the stock to 0 writes a movement per branch, whose FK asks for the branch;
 * with the variants and the stock rows already held, a transfer (branch
 * FOR UPDATE → variant) or a branch close at the same instant was a deadlock.
 *
 * `PRODUCT_DELETE_HAS_ACTIVE_BATCHES` applies to BOTH paths, like a
 * variant's: a never-sold product with a lot with units, a supplier claim or a
 * pending report is not deleted either (the cascade would take them without a
 * word — sales-bajo-product-delete-lots-and-batch-lock.md).
 *
 * The hard delete otherwise keeps today's behavior: stock rows, the lots left
 * (all at 0, nothing pending), its campaign rows and bundle items go in
 * cascade. There's no stock history to lose (that would have archived it).
 */
export async function archiveOrDeleteProductData(
    tx: PrismaTransactionClient,
    productId: string,
    actorUserId: string | null = null,
): Promise<'deleted' | 'archived'> {
    await lockStoreBranchesForStockData(tx, { productId });

    // The product row (same as updateFullProductData), then its variants
    const [product] = await tx.$queryRaw<{ deleted_at: Date | null }[]>(Prisma.sql`
        SELECT deleted_at FROM products WHERE id = ${productId} FOR UPDATE
    `);
    if (!product || product.deleted_at) {
        throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    const variants = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM product_variants WHERE product_id = ${productId} ORDER BY id FOR UPDATE
    `);

    const pendingOrderItem = await tx.orderItem.findFirst({
        where: { productId, order: { lifecycleStatus: { in: ['QUOTE', 'OPEN'] } } },
        select: { id: true },
    });
    // An unsold product has no order line, so this only ever blocks an archive
    if (pendingOrderItem) {
        throw new Error(PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_PENDING_ORDERS);
    }

    // Before the delete-or-archive split: both paths (sales-bajo-product-delete-lots-and-batch-lock.md)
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

    // No history (never sold, no stock movement on any variant): a real
    // delete. The lots left are all at 0 with nothing pending (checked above)
    // and go with it in cascade; there can't be a BatchConsumption (Restrict)
    // without a sale of this product. A movement means history: the cascade
    // would wipe it (sales-bajo-variant-hard-delete-history.md).
    const anyOrderItem = await tx.orderItem.findFirst({
        where: { productId },
        select: { id: true },
    });
    const anyMovement = anyOrderItem
        ? null
        : await tx.inventoryMovement.findFirst({ where: { variant: { productId } }, select: { id: true } });
    // A like is history too: the user's like, and the store's count, must outlive the product
    const anyLike =
        anyOrderItem || anyMovement ? null : await tx.productLike.findFirst({ where: { productId }, select: { id: true } });
    if (!anyOrderItem && !anyMovement && !anyLike) {
        await tx.product.delete({ where: { id: productId } });
        return 'deleted';
    }

    await clearVariantStockRowsData(tx, variants.map((v) => v.id), actorUserId, PRODUCT_DELETED_MOVEMENT_REASON);
    await archiveVariantsData(tx, { productId });
    // Out of its promos, like the cascade of a real delete: a deleted product
    // (or archived variant) left in a campaign made it impossible to edit
    await tx.saleEventProduct.deleteMany({ where: { productId } });
    await tx.saleEventVariant.deleteMany({ where: { variant: { productId } } });
    await tx.product.update({ where: { id: productId }, data: { status: 'ARCHIVED', deletedAt: new Date() } });
    return 'archived';
}
