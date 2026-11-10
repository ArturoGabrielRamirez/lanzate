import { prisma } from '@/lib/prisma';

import type { ProductImage } from '@prisma/client';


export async function getProductAdminImagesData(
  productId: string,
  storeId: string,
): Promise<{ images: ProductImage[]; name: string } | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId, storeId, deletedAt: null }, // deleted products are hidden (sales-bajo-archived-variant-stock.md)
    select: {
      name: true,
      images: {
        orderBy: { position: 'asc' },
      },
    },
  });

  if (!product) return null;
  return product;
}
