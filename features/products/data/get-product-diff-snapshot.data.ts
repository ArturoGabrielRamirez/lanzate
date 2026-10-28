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

/** The product's active variants with the fields an edit can change, as they are now. */
export async function getProductVariantsDiffSnapshotData(productId: string) {
  return prisma.productVariant.findMany({
    where: { productId, deletedAt: null },
    select: { id: true, sku: true, price: true, cost: true, barcode: true },
  });
}

/** The variant fields an edit can change, as they are now. */
export async function getVariantDiffSnapshotData(variantId: string) {
  return prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { sku: true, price: true, cost: true, barcode: true },
  });
}
