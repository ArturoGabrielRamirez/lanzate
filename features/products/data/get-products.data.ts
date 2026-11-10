/**
 * Get Products Data Function
 *
 * Pure database operation to retrieve paginated products for a store.
 * Supports filtering by status, search (including SKU), and various product flags.
 * Returns paginated result with metadata.
 *
 * @param filters - Filtering and pagination parameters
 * @returns Paginated products with metadata
 *
 * @example
 * const result = await getProductsData({
 *   storeId: 'store-123',
 *   page: 1,
 *   pageSize: 10,
 *   search: 'laptop',
 *   status: 'ACTIVE',
 *   sortBy: 'createdAt',
 *   sortOrder: 'desc'
 * });
 */

import { PRODUCT_DEFAULT_PAGE_SIZE } from '@/features/products/constants';
import type { GetProductsFilters, PaginatedProducts } from '@/features/products/types/product.types';
import { buildVariantAttributeWhere } from '@/features/products/utils/build-attribute-where';
import { buildBaseProductWhere } from '@/features/products/utils/build-product-where';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function getProductsData(
  filters: GetProductsFilters
): Promise<PaginatedProducts> {
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? PRODUCT_DEFAULT_PAGE_SIZE;
  const skip = (page - 1) * pageSize;
  const sortBy = filters.sortBy ?? 'createdAt';
  const sortOrder = filters.sortOrder ?? 'desc';

  // Shared with getProductFacetsData so the listing and its facet counts can
  // never silently disagree on what counts as "matching" (see
  // buildBaseProductWhere's doc comment).
  const where = buildBaseProductWhere(filters);
  const matchingVariantWhere = buildVariantAttributeWhere(filters.attributes);

  // Quota count should ignore filters and include all statuses — but not
  // deleted products (sales-bajo-archived-variant-stock.md)
  const whereAll: Prisma.ProductWhereInput = {
    storeId: filters.storeId,
    deletedAt: null,
  };

  // Build orderBy clause
  let orderBy: Prisma.ProductOrderByWithRelationInput;

  if (sortBy === 'price') {
    // TODO: Implement sorting by minimum variant price
    // For now fallback to createdAt
    orderBy = { createdAt: sortOrder };
  } else if (sortBy === 'stock') {
    // TODO: Implement sorting by total stock
    orderBy = { createdAt: sortOrder };
  } else {
    orderBy = { [sortBy]: sortOrder };
  }

  const now = new Date();

  // Execute count, findMany, and ALL_STORE active campaign check in parallel
  const [total, totalAll, data, activeStoreWideCampaignCount] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.count({ where: whereAll }),
    prisma.product.findMany({
      where,
      skip,
      take: pageSize,
      orderBy,
      include: {
        images: {
          orderBy: {
            position: 'asc',
          },
        },
        variants: {
          where: { deletedAt: null, ...matchingVariantWhere },
          include: {
            inventory: {
              // M25 (resto): closed branches must not inflate totalStock.
              // branch.deletedAt is still selected below so branchDeletedAt
              // keeps coming through as null, not removed for callers that
              // read it — it just can no longer be non-null in practice.
              where: {
                branch: { deletedAt: null },
                ...(filters.branchId ? { branchId: filters.branchId } : {}),
              },
              include: {
                branch: {
                  select: { name: true, deletedAt: true },
                },
              },
            },
            attributeValues: {
              include: {
                attributeValue: {
                  include: {
                    attribute: true,
                  },
                },
              },
            },
            // Variant picked by a specific-products campaign (point 10)
            _count: {
              select: {
                saleEventVariants: {
                  where: {
                    saleEvent: {
                      startAt: { lte: now },
                      OR: [{ endAt: null }, { endAt: { gt: now } }],
                      scope: 'SPECIFIC_PRODUCTS',
                    },
                  },
                },
              },
            },
          },
        },
        _count: {
          select: {
            saleEventProducts: {
              where: {
                saleEvent: {
                  startAt: { lte: now },
                  OR: [{ endAt: null }, { endAt: { gt: now } }],
                  scope: 'SPECIFIC_PRODUCTS',
                },
              },
            },
          },
        },
      },
    }),
    prisma.saleEvent.count({
      where: {
        storeId: filters.storeId,
        scope: 'ALL_STORE',
        startAt: { lte: now },
        OR: [{ endAt: null }, { endAt: { gt: now } }],
      },
    }),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  // Serialize Decimal fields to numbers for Client Component compatibility
  const serializedData = data.map((product) => {
    const { _count, ...productWithoutCount } = product;
    return {
      ...productWithoutCount,
      variants: product.variants.map(({ attributeValues: _prismaAttributeValues, inventory: _inventory, _count: _variantCount, ...variant }) => ({
        ...variant,
        price: variant.price.toNumber(),
        promotionalPrice: variant.promotionalPrice?.toNumber() ?? null,
        cost: variant.cost?.toNumber() ?? null,
        totalStock: _inventory.reduce((sum, inv) => sum + inv.quantity, 0),
        inventory: _inventory.map((inv) => ({
          branchId: inv.branchId,
          branchName: inv.branch.name,
          quantity: inv.quantity,
          lowStockThreshold: inv.lowStockThreshold,
          branchDeletedAt: inv.branch.deletedAt,
        })),
        attributeValues: _prismaAttributeValues ? _prismaAttributeValues.map(av => ({
          value: av.attributeValue.value,
          attribute: {
            name: av.attributeValue.attribute.name,
            type: av.attributeValue.attribute.type,
          }
        })) : [],
      })),
      hasActiveCampaign:
        activeStoreWideCampaignCount > 0 ||
        _count.saleEventProducts > 0 ||
        product.variants.some((variant) => variant._count.saleEventVariants > 0),
    };
  });

  return {
    data: serializedData,
    total,
    totalAll,
    page,
    pageSize,
    totalPages,
  };
}
