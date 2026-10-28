import { prisma } from '@/features/core';
import type { ProductExpiryVariantOption } from '@/features/product-expiry/types';

export async function getProductVariantsForBatchData(
  productId: string,
  storeId: string,
): Promise<ProductExpiryVariantOption[]> {
  const variants = await prisma.productVariant.findMany({
    where: { productId, deletedAt: null, product: { storeId } },
    select: {
      id: true,
      sku: true,
      attributeValues: {
        include: { attributeValue: { include: { attribute: true } } },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  return variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    attributeValues: v.attributeValues.map((av) => ({
      value: av.attributeValue.value,
      attribute: { name: av.attributeValue.attribute.name },
    })),
  }));
}
