import { ProductStatus } from '@prisma/client'

import { prisma } from '@/lib/prisma'

export async function getVariantByBarcodeData(barcode: string, storeId: string) {
  return prisma.productVariant.findFirst({
    where: {
      barcode: { equals: barcode, mode: 'insensitive' },
      product: { storeId, status: ProductStatus.ACTIVE },
    },
    select: {
      id: true,
      sku: true,
      price: true,
      promotionalPrice: true,
      cost: true,
      trackInventory: true,
      product: {
        select: {
          id: true,
          name: true,
          trackInventory: true,
          images: { select: { url: true }, take: 1, orderBy: { position: 'asc' } },
        },
      },
      attributeValues: {
        select: {
          attributeValue: { select: { value: true } },
        },
      },
      inventory: {
        select: { quantity: true },
      },
    },
  })
}
