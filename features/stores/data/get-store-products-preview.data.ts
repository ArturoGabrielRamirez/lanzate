/**
 * Get Store Products Preview Data Function
 *
 * Pure database operation to retrieve products with images and variants
 * for display on the store detail page preview.
 */

import { prisma } from '@/lib/prisma';

import type { Product, ProductImage, ProductVariant } from '@prisma/client';

type SerializedVariant = Omit<ProductVariant, 'price' | 'promotionalPrice' | 'cost'> & {
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
};

export type ProductWithRelations = Product & {
  images: ProductImage[];
  variants: SerializedVariant[];
};

/**
 * Fetches products with their images and variants for store preview
 *
 * @param storeId - The store ID to fetch products for
 * @param limit - Maximum number of products to return (default 10)
 * @returns Array of products with images and variants
 */
export async function getStoreProductsPreviewData(
  storeId: string,
  limit: number = 10
): Promise<ProductWithRelations[]> {
  const data = await prisma.product.findMany({
    where: {
      storeId,
      status: 'ACTIVE',
    },
    include: {
      images: true,
      variants: true,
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
