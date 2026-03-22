import { prisma } from '@/lib/prisma';

/**
 * Converts a variable product to a simple product by removing all its attributes.
 *
 * Deleting ProductAttribute cascades to:
 *   ProductAttributeValue → VariantAttributeValue
 *
 * The existing ProductVariant record is kept intact (SKU, price, stock preserved),
 * but with no attributeValues it becomes a "simple variant".
 */
export async function convertToSimpleProductData(productId: string): Promise<void> {
  await prisma.productAttribute.deleteMany({ where: { productId } });
}
