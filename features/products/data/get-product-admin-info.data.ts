import { prisma } from '@/lib/prisma';

import type { ProductStatus } from '@prisma/client';


export type AdminProductInfoData = {
  name: string;
  description: string | null;
  brand: string | null;
  status: ProductStatus;
  isNew: boolean;
  isFeatured: boolean;
  isOnSale: boolean;
  _count: { variants: number };
  variants: Array<{ sku: string }>;
};

export async function getProductAdminInfoData(
  productId: string,
  storeId: string,
): Promise<AdminProductInfoData | null> {
  return prisma.product.findUnique({
    where: { id: productId, storeId },
    select: {
      name: true,
      description: true,
      brand: true,
      status: true,
      isNew: true,
      isFeatured: true,
      isOnSale: true,
      _count: {
        select: { variants: true },
      },
      variants: {
        take: 1,
        orderBy: { createdAt: 'asc' },
        select: { sku: true },
      },
    },
  });
}
