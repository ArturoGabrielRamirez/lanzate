import { prisma } from '@/lib/prisma';

/** The product fields an edit can change, as they are now. Used to tell what an edit changed. */
export async function getProductDiffSnapshotData(productId: string) {
  return prisma.product.findUnique({
    where: { id: productId },
    select: {
      name: true, description: true, slug: true, brand: true, status: true, isDigital: true,
      isFeatured: true, isNew: true, allowPromotions: true, trackInventory: true, tracksExpiry: true,
      expiryAlertDaysOverride: true, seoTitle: true, seoDescription: true, urlSlug: true, ogImageUrl: true,
    },
  });
}
