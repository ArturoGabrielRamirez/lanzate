import { prisma } from '@/lib/prisma';

/** The product's active variants with the fields an edit can change, as they are now. */
export async function getProductVariantsDiffSnapshotData(productId: string) {
  return prisma.productVariant.findMany({
    where: { productId, deletedAt: null },
    select: { id: true, sku: true, price: true, cost: true, barcode: true },
  });
}
