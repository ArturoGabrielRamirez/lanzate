/**
 * Get Product Admin Detail Data Function
 *
 * Fetches a product with all relations needed for the admin detail page:
 * - Variant attribute values with attribute metadata (name, type)
 * - Variant inventory per branch (for totalStock computation)
 * - Images, attributes, digital/physical product, counts
 *
 * Security: filters by both productId AND storeId to ensure the product
 * belongs to the store making the request.
 */

import type { AdminProductDetail, AdminProductVariant } from '@/features/products/types/product-detail.types';
import type { ProductWithAllRelations } from '@/features/products/types/product.types';
import { prisma } from '@/lib/prisma';

export async function getProductAdminDetailData(
  productId: string,
  storeId: string
): Promise<AdminProductDetail | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId, storeId },
    include: {
      variants: {
        include: {
          attributeValues: {
            include: {
              attributeValue: {
                include: {
                  attribute: true,
                },
              },
            },
          },
          inventory: {
            include: {
              branch: {
                select: { name: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
      images: {
        orderBy: { position: 'asc' },
      },
      attributes: {
        include: {
          values: true,
        },
      },
      digitalProduct: true,
      physicalProduct: true,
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

  // Transform variants: serialize Decimal fields, compute totalStock, flatten attributeValues
  const adminVariants: AdminProductVariant[] = product.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    barcode: v.barcode,
    price: v.price.toNumber(),
    promotionalPrice: v.promotionalPrice?.toNumber() ?? null,
    cost: v.cost?.toNumber() ?? null,
    totalStock: v.inventory.reduce((sum, inv) => sum + inv.quantity, 0),
    inventory: v.inventory.map((inv) => ({
      branchName: inv.branch.name,
      quantity: inv.quantity,
    })),
    attributeValues: v.attributeValues.map((av) => ({
      attribute: {
        name: av.attributeValue.attribute.name,
        type: av.attributeValue.attribute.type,
      },
      value: av.attributeValue.value,
    })),
  }));

  return {
    ...(product as unknown as ProductWithAllRelations),
    variants: adminVariants,
  };
}
