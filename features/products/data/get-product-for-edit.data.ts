/**
 * Get Product For Edit Data Function
 *
 * Fetches a product with all relationships including attributeValues on each variant.
 * The attributeValues are required to reconstruct the form state for editing.
 */

import type { ProductForEdit } from '@/features/products/types/edit-product-form.types';
import { prisma } from '@/lib/prisma';

export async function getProductForEditData(productId: string): Promise<ProductForEdit | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: {
      variants: {
        orderBy: { createdAt: 'asc' },
        include: {
          attributeValues: true,
          inventory: { select: { quantity: true } },
        },
      },
      images: {
        orderBy: { position: 'asc' },
      },
      digitalProduct: true,
      physicalProduct: true,
      attributes: {
        include: {
          values: true,
        },
      },
      _count: {
        select: {
          variants: true,
          images: true,
          reviews: true,
        },
      },
    },
  });

  if (!product) return null;

  // Serialize Decimal fields to numbers for Client Component / Server Action compatibility
  const serialized = {
    ...product,
    variants: product.variants.map((v) => ({
      ...v,
      price: v.price.toNumber(),
      promotionalPrice: v.promotionalPrice?.toNumber() ?? null,
      cost: v.cost?.toNumber() ?? null,
      totalStock: v.inventory.length > 0
        ? v.inventory.reduce((sum, inv) => sum + inv.quantity, 0)
        : null,
    })),
  };

  return serialized as unknown as ProductForEdit;
}
