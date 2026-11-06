import { prisma } from '@/lib/prisma';

/**
 * Get Order Item with Order Data
 *
 * Used for validating that a user has purchased a product before allowing a
 * review, and (via `fulfillment`, D9) before handing out a digital download:
 * `digitalStatus` says whether the store already made this item available.
 */
export async function getOrderItemWithOrderData(orderItemId: string) {
    return await prisma.orderItem.findUnique({
        where: { id: orderItemId },
        include: {
            order: true,
            product: true,
            variant: true,
            fulfillment: true,
        },
    });
}

/**
 * Check Product Ownership by Store
 */
export async function checkProductOwnershipData(productId: string, storeId: string) {
    return await prisma.product.findFirst({
        where: {
            id: productId,
            storeId,
        },
        select: { id: true },
    });
}

/**
 * Check Variant Ownership by Store
 *
 * Traverses variant → product → store to verify the variant belongs to the given store.
 */
export async function checkVariantOwnershipData(variantId: string, storeId: string) {
    return await prisma.productVariant.findFirst({
        where: {
            id: variantId,
            product: { storeId },
        },
        select: { id: true },
    });
}

/**
 * Bulk Status Update Data
 */
export async function bulkUpdateProductStatusData(
    productIds: string[],
    storeId: string,
    status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'
) {
    return await prisma.product.updateMany({
        where: {
            id: { in: productIds },
            storeId,
        },
        data: { status },
    });
}

/**
 * Bulk Delete Products Data
 *
 * Products with existing order history can't be hard-deleted (Order.items →
 * product is onDelete: Restrict), so those are archived instead. The caller
 * doesn't need to know which path was taken — both count as "deleted".
 */
export async function bulkDeleteProductsData(productIds: string[], storeId: string) {
    const blocked = await prisma.product.findMany({
        where: {
            id: { in: productIds },
            storeId,
            orderItems: { some: {} },
        },
        select: { id: true },
    });
    const blockedIds = blocked.map((p) => p.id);
    const deletableIds = productIds.filter((id) => !blockedIds.includes(id));

    const [deleted, archived] = await prisma.$transaction([
        prisma.product.deleteMany({
            where: { id: { in: deletableIds }, storeId },
        }),
        prisma.product.updateMany({
            where: { id: { in: blockedIds }, storeId },
            data: { status: 'ARCHIVED' },
        }),
    ]);

    return { count: deleted.count + archived.count };
}
