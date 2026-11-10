/**
 * Delete Product Service
 *
 * Business logic for deleting a product.
 * Prisma handles cascade deletion of related data (variants, images, etc.)
 * based on the schema configuration.
 *
 * @param productId - The ID of the product to delete
 * @param storeId - The store ID (for ownership validation)
 * @returns void
 * @throws Error if product not found or doesn't belong to store
 */

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { checkProductOwnershipData, bulkUpdateProductStatusData } from '@/features/products/data';
import { archiveOrDeleteProductData } from '@/features/products/data/archive-or-delete-product.data';
import { prisma } from '@/lib/prisma';

/** Rejections of archiveOrDeleteProductData that a bulk delete skips instead of failing. */
const BLOCKING_DELETE_ERRORS: string[] = [
  PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_PENDING_ORDERS,
  PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_ACTIVE_BATCHES,
];

/**
 * Delete Product Service
 *
 * From the caller's perspective this always reads as a delete. Products with
 * existing order history can't be hard-deleted (Order.items → product is
 * onDelete: Restrict), so those are archived instead — the user never sees
 * that distinction, and archived products are excluded from the default
 * product listing (getProductsData) so they disappear just like a real delete.
 * Archiving this way takes the stock to 0 and is blocked by an order in
 * progress or by batches with units — see archiveOrDeleteProductData.
 *
 * @param productId - The ID of the product to delete
 * @param storeId - The store ID (for ownership validation)
 * @param actorUserId - recorded on the stock adjustments an archive writes
 */
export async function deleteProductService(
  productId: string,
  storeId: string,
  actorUserId: string | null = null,
): Promise<void> {
  // Verify product exists and belongs to the store via data layer
  const product = await checkProductOwnershipData(productId, storeId);

  if (!product) {
    throw new Error(PRODUCT_ERROR_MESSAGES.DELETE_PERMISSION_DENIED);
  }

  await prisma.$transaction((tx) => archiveOrDeleteProductData(tx, productId, actorUserId));
}

/**
 * Bulk Delete Products Service
 *
 * Each product goes through the same rule as the single delete, in its own
 * transaction. A product blocked by an order in progress or by batches is
 * skipped (and counted in `skipped`) instead of failing the whole selection.
 */
export async function bulkDeleteProductsService(
  productIds: string[],
  storeId: string,
  actorUserId: string | null = null,
): Promise<{ count: number; skipped: number }> {
  const owned = await prisma.product.findMany({
    where: { id: { in: productIds }, storeId },
    select: { id: true },
  });

  let count = 0;
  let skipped = 0;
  for (const { id } of owned) {
    try {
      await prisma.$transaction((tx) => archiveOrDeleteProductData(tx, id, actorUserId));
      count += 1;
    } catch (error) {
      if (error instanceof Error && BLOCKING_DELETE_ERRORS.includes(error.message)) {
        skipped += 1;
        continue;
      }
      throw error;
    }
  }
  return { count, skipped };
}

/**
 * Bulk Update Product Status Service
 */
export async function bulkUpdateProductStatusService(
  productIds: string[],
  storeId: string,
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'
): Promise<number> {
  const result = await bulkUpdateProductStatusData(productIds, storeId, status);
  return result.count;
}
