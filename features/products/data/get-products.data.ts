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

  // Build where clause
  const where: Prisma.ProductWhereInput = {
    storeId: filters.storeId,
  };

  // Quota count should ignore filters and include all statuses
  const whereAll: Prisma.ProductWhereInput = {
    storeId: filters.storeId,
  };

  // Add optional filters. No explicit status filter = default listing, which
  // excludes ARCHIVED — deleting a product with order history archives it
  // under the hood (see deleteProductService) and it must disappear from the
  // default view just like a hard delete would. Archived products are only
  // reachable by explicitly filtering for status "ARCHIVED".
  if (filters.status) {
    where.status = filters.status;
  } else {
    where.status = { not: 'ARCHIVED' };
  }
  if (filters.isDigital !== undefined) where.isDigital = filters.isDigital;
  if (filters.isFeatured !== undefined) where.isFeatured = filters.isFeatured;
  if (filters.isNew !== undefined) where.isNew = filters.isNew;

  // Add search filter (search in name, description, slug, and variant SKUs)
  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: 'insensitive' } },
      { description: { contains: filters.search, mode: 'insensitive' } },
      { slug: { contains: filters.search, mode: 'insensitive' } },
      { variants: { some: { sku: { contains: filters.search, mode: 'insensitive' }, deletedAt: null } } },
      { variants: { some: { barcode: { contains: filters.search, mode: 'insensitive' }, deletedAt: null } } },
    ];
  }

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
          where: { deletedAt: null },
          include: {
            inventory: {
              where: filters.branchId ? { branchId: filters.branchId } : undefined,
              include: {
                branch: {
                  // deletedAt is selected (not filtered) so downstream callers can
                  // exclude archived branches from stock-availability calculations
                  // without changing the existing totalStock/inventory semantics here.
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
          },
        },
        _count: {
          select: {
            saleEventProducts: {
              where: {
                saleEvent: {
                  startAt: { lte: now },
                  OR: [{ endAt: null }, { endAt: { gte: now } }],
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
        OR: [{ endAt: null }, { endAt: { gte: now } }],
      },
    }),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  // Serialize Decimal fields to numbers for Client Component compatibility
  const serializedData = data.map((product) => {
    const { _count, ...productWithoutCount } = product;
    return {
      ...productWithoutCount,
      variants: product.variants.map(({ attributeValues: _prismaAttributeValues, inventory: _inventory, ...variant }) => ({
        ...variant,
        price: variant.price.toNumber(),
        promotionalPrice: variant.promotionalPrice?.toNumber() ?? null,
        cost: variant.cost?.toNumber() ?? null,
        totalStock: _inventory.reduce((sum, inv) => sum + inv.quantity, 0),
        inventory: _inventory.map((inv) => ({
          branchName: inv.branch.name,
          quantity: inv.quantity,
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
      hasActiveCampaign: activeStoreWideCampaignCount > 0 || _count.saleEventProducts > 0,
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
