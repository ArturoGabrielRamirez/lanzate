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

import { cache } from 'react';

import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import type { AdminProductDetail, AdminProductVariant } from '@/features/products/types/product-detail.types';
import type { ProductWithAllRelations } from '@/features/products/types/product.types';
import { isStockTracked } from '@/features/products/utils/is-stock-tracked';
import { prisma } from '@/lib/prisma';

export const getProductAdminDetailData = cache(async function getProductAdminDetailDataImpl(
  productId: string,
  storeId: string
): Promise<AdminProductDetail | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId, storeId, deletedAt: null }, // deleted products are hidden (sales-bajo-archived-variant-stock.md)
    include: {
      variants: {
        where: { deletedAt: null },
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
            // M25 (resto): closed branches must not inflate totalStock/branchCount.
            where: { branch: { deletedAt: null } },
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
    isStockTracked: isStockTracked({ productTrackInventory: product.trackInventory, variantTrackInventory: v.trackInventory }),
    tracksExpiry: product.tracksExpiry,
    inventory: v.inventory.map((inv) => ({
      branchId: inv.branchId,
      branchName: inv.branch.name,
      quantity: inv.quantity,
      lowStockThreshold: inv.lowStockThreshold,
    })),
    attributeValues: v.attributeValues.map((av) => ({
      attribute: {
        name: av.attributeValue.attribute.name,
        type: av.attributeValue.attribute.type,
      },
      value: av.attributeValue.value,
    })),
  }));

  // Derived product-level stats
  // Unlimited variants have no stock to add up, run out of or run low on
  const trackedVariants = adminVariants.filter((v) => v.isStockTracked);
  const totalStock = trackedVariants.reduce((sum, v) => sum + v.totalStock, 0);
  const allBranches = new Set(trackedVariants.flatMap((v) => v.inventory.map((i) => i.branchName)));
  const branchCount = allBranches.size;
  const storeBranchCount = await prisma.branch.count({ where: { storeId, deletedAt: null } });
  const prices = adminVariants.map((v) => v.price);
  const priceRange = prices.length > 0
    ? { min: Math.min(...prices), max: Math.max(...prices) }
    : { min: 0, max: 0 };
  let lowStockVariantCount = 0;
  let outOfStockVariantCount = 0;
  for (const v of trackedVariants) {
    if (v.totalStock === 0) {
      outOfStockVariantCount++;
    } else {
      const threshold = v.inventory.length > 0
        ? Math.min(...v.inventory.map((i) => i.lowStockThreshold))
        : LOW_STOCK_DEFAULT_THRESHOLD;
      if (v.totalStock <= threshold) lowStockVariantCount++;
    }
  }

  return {
    ...(product as unknown as ProductWithAllRelations),
    variants: adminVariants,
    totalStock,
    hasTrackedStock: trackedVariants.length > 0,
    unlimitedVariantCount: adminVariants.length - trackedVariants.length,
    branchCount,
    storeBranchCount,
    lowStockVariantCount,
    outOfStockVariantCount,
    priceRange,
  };
});
