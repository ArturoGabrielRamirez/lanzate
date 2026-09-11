/**
 * Get Batches By Store Data Function
 *
 * Returns paginated ProductBatch rows for a store, with optional filters.
 * Includes product, variant, and branch relations.
 */

import { prisma } from '@/features/core';
import type { ExpiryStatus, ProductBatchWithRelations } from '@/features/product-expiry/types';

const PAGE_SIZE = 25;

export interface GetBatchesByStoreFilters {
  status?: ExpiryStatus | 'ALL';
  branchId?: string;
  categoryId?: string;
  page?: number;
}

export interface GetBatchesByStoreParams {
  storeId: string;
  filters?: GetBatchesByStoreFilters;
}

export interface GetBatchesByStoreResult {
  batches: ProductBatchWithRelations[];
  total: number;
  page: number;
  pageSize: number;
}

export async function getBatchesByStoreData({
  storeId,
  filters = {},
}: GetBatchesByStoreParams): Promise<GetBatchesByStoreResult> {
  const { branchId, page = 1 } = filters;
  const skip = (page - 1) * PAGE_SIZE;

  const where = {
    storeId,
    ...(branchId ? { branchId } : {}),
  };

  const [batches, total] = await Promise.all([
    prisma.productBatch.findMany({
      where,
      include: {
        product: {
          include: {
            variants: {
              select: { id: true, price: true, cost: true },
              orderBy: { createdAt: 'asc' as const },
              take: 1,
            },
          },
        },
        variant: true,
        branch: true,
        adjustments: {
          where: { status: 'PENDING' },
          orderBy: { createdAt: 'desc' as const },
          take: 1,
        },
      },
      orderBy: [
        { expiryDate: 'asc' },
        { createdAt: 'desc' },
      ],
      take: PAGE_SIZE,
      skip,
    }),
    prisma.productBatch.count({ where }),
  ]);

  return {
    batches,
    total,
    page,
    pageSize: PAGE_SIZE,
  };
}
