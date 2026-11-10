/**
 * Get Product For Edit Data Function
 *
 * Fetches a product with all relationships including attributeValues on each variant.
 * The attributeValues are required to reconstruct the form state for editing.
 */

import { getActiveBatchQuantitySumData } from '@/features/product-expiry/data/get-active-batch-quantity-sum.data';
import type { ProductForEdit } from '@/features/products/types/edit-product-form.types';
import { prisma } from '@/lib/prisma';

export async function getProductForEditData(productId: string): Promise<ProductForEdit | null> {
  const [product, activeBatchQuantitySum] = await Promise.all([
    prisma.product.findUnique({
      where: { id: productId, deletedAt: null }, // deleted products are hidden (sales-bajo-archived-variant-stock.md)
      include: {
        variants: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
          include: {
            attributeValues: true,
            // Active branches only — same rows "Ajustar stock" lists and
            // updateFullProductData counts to decide whether a variant
            // already has stock; branchId travels too since the edit form
            // shows the per-branch breakdown (read-only).
            inventory: { where: { branch: { deletedAt: null } }, select: { branchId: true, quantity: true } },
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
            variants: { where: { deletedAt: null } },
            images: true,
            reviews: true,
          },
        },
      },
    }),
    getActiveBatchQuantitySumData(productId),
  ]);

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
    activeBatchQuantitySum,
  };

  return serialized as unknown as ProductForEdit;
}
