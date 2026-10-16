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

import { Prisma } from '@prisma/client';

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import {
  checkProductOwnershipData,
  bulkDeleteProductsData,
  bulkUpdateProductStatusData,
} from '@/features/products/data';
import { prisma } from '@/lib/prisma'; // Still needed for single delete? Actually I should create deleteProductData if not exists.

function isForeignKeyViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003';
}

/**
 * Delete Product Service
 *
 * Business logic for deleting a product.
 *
 * From the caller's perspective this always reads as a delete. Products with
 * existing order history can't be hard-deleted (Order.items → product is
 * onDelete: Restrict), so those are archived instead — the user never sees
 * that distinction, and archived products are excluded from the default
 * product listing (getProductsData) so they disappear just like a real delete.
 *
 * @param productId - The ID of the product to delete
 * @param storeId - The store ID (for ownership validation)
 */
export async function deleteProductService(
  productId: string,
  storeId: string
): Promise<void> {
  // Verify product exists and belongs to the store via data layer
  const product = await checkProductOwnershipData(productId, storeId);

  if (!product) {
    throw new Error(PRODUCT_ERROR_MESSAGES.DELETE_PERMISSION_DENIED);
  }

  try {
    await prisma.product.delete({
      where: { id: productId },
    });
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      await prisma.product.update({
        where: { id: productId },
        data: { status: 'ARCHIVED' },
      });
      return;
    }
    throw error;
  }
}

/**
 * Bulk Delete Products Service
 */
export async function bulkDeleteProductsService(
  productIds: string[],
  storeId: string
): Promise<number> {
  const result = await bulkDeleteProductsData(productIds, storeId);
  return result.count;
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
