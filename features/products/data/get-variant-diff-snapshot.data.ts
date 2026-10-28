import { prisma } from '@/lib/prisma';

/** The variant fields an edit can change, as they are now. */
export async function getVariantDiffSnapshotData(variantId: string) {
  return prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { sku: true, price: true, cost: true, barcode: true },
  });
}
