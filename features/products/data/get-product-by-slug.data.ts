/**
 * Get Product By Slug Data Function
 *
 * Pure database operation to retrieve a product by its slug within a store.
 * Used primarily for public storefront pages where products are accessed by URL.
 * Includes variants, images, digital product info, attributes, and aggregate counts.
 *
 * @param storeId - Store ID to search within
 * @param slug - Product slug (URL-friendly identifier)
 * @returns Product with all relations or null if not found
 *
 * @example
 * const product = await getProductBySlugData('store-123', 'my-product-slug');
 * if (product) {
 *   console.log(product.name);
 *   console.log(product.variants[0]?.price);
 * }
 */

import { type Prisma } from '@prisma/client';

import { PRODUCT_STATUS_ACTIVE } from '@/features/products/constants';
import { prisma } from '@/lib/prisma';


/**
 * Exact shape returned by this query's `include` tree — not the narrower
 * `ProductWithAllRelations` (shared with `create-full-product.data.ts`,
 * which only ever needs `attributeValueId` per variant). This function
 * also needs each variant's attribute name/type/value for the public
 * variant selector, so it gets its own precise payload type instead of
 * forcing that shape through an `as` cast.
 */
export type ProductBySlugResult = Prisma.ProductGetPayload<{
  include: {
    variants: {
      include: {
        inventory: true;
        attributeValues: {
          include: {
            attributeValue: {
              include: { attribute: true };
            };
          };
        };
      };
    };
    images: true;
    digitalProduct: true;
    attributes: { include: { values: true } };
    _count: { select: { variants: true; images: true; reviews: true } };
  };
}>;

export async function getProductBySlugData(
  storeId: string,
  slug: string
): Promise<ProductBySlugResult | null> {
  const product = await prisma.product.findFirst({
    where: {
      storeId,
      slug,
      status: PRODUCT_STATUS_ACTIVE, // Only return active products for public access
    },
    include: {
      variants: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'asc' },
        include: {
          inventory: true,
          attributeValues: {
            include: {
              attributeValue: {
                include: {
                  attribute: true,
                },
              },
            },
          },
        },
      },
      images: {
        orderBy: { position: 'asc' },
      },
      digitalProduct: true,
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
  });

  return product;
}
