import type { AdminProductInfoData } from '@/features/products/types/product-detail.types';
import { prisma } from '@/lib/prisma';

export async function getProductAdminInfoData(
  productId: string,
  storeId: string,
): Promise<AdminProductInfoData | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId, storeId, deletedAt: null }, // deleted products are hidden (sales-bajo-archived-variant-stock.md)
    select: {
      storeId: true,
      name: true,
      description: true,
      brand: true,
      status: true,
      isNew: true,
      isFeatured: true,
      trackInventory: true,
      tracksExpiry: true,
      expiryAlertDaysOverride: true,
      allowPromotions: true,
      isDigital: true,
      seoTitle: true,
      seoDescription: true,
      urlSlug: true,
      attributes: {
        select: {
          id: true,
          name: true,
          type: true,
          values: {
            select: { id: true, value: true },
          },
        },
      },
      physicalProduct: {
        select: {
          weight: true,
          weightUnit: true,
          width: true,
          widthUnit: true,
          height: true,
          heightUnit: true,
          depth: true,
          depthUnit: true,
        },
      },
      _count: {
        select: { variants: { where: { deletedAt: null } } },
      },
      variants: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          sku: true,
          attributeValues: {
            select: {
              attributeValue: {
                select: { value: true },
              },
            },
          },
        },
      },
    },
  });

  if (!product) return null;

  return {
    ...product,
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      attributeValues: v.attributeValues.map((av) => ({ value: av.attributeValue.value })),
    })),
  };
}
