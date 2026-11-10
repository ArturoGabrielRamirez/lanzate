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
            // A deleted product is gone for every action (sales-bajo-archived-variant-stock.md)
            deletedAt: null,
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
            // An archived variant (or one of a deleted product) can't be edited:
            // its SKU was freed and its stock is 0 (sales-bajo-archived-variant-stock.md)
            deletedAt: null,
            product: { storeId, deletedAt: null },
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
            // A deleted product can't be reactivated (sales-bajo-archived-variant-stock.md)
            deletedAt: null,
        },
        data: { status },
    });
}
