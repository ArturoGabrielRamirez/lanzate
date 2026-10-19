/**
 * Get Store Products Preview Data Function
 *
 * Pure database operation to retrieve products with images and variants
 * for display on the store detail page preview.
 */

import { PRODUCT_STATUS_ACTIVE } from '@/features/products/constants';
import type { ProductWithRelations } from '@/features/stores/types/store';
import { prisma } from '@/lib/prisma';


/**
 * Fetches products with their images and variants for store preview
 *
 * @param storeId - The store ID to fetch products for
 * @param limit - Maximum number of products to return (default 10)
 * @returns Array of products with images and serialized variants
 */
export async function getStoreProductsPreviewData(
  storeId: string,
  limit: number = 10
): Promise<ProductWithRelations[]> {
  const data = await prisma.product.findMany({
    where: {
      storeId,
      status: PRODUCT_STATUS_ACTIVE,
    },
    include: {
      images: true,
      variants: { where: { deletedAt: null } },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  return data.map((product) => ({
    ...product,
    variants: product.variants.map((v) => ({
      ...v,
      price: v.price.toNumber(),
      promotionalPrice: v.promotionalPrice?.toNumber() ?? null,
      cost: v.cost?.toNumber() ?? null,
    })),
  }));
}
