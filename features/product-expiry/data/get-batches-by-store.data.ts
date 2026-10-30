/**
 * Get Batches By Store Data Function
 *
 * Returns paginated ProductBatch rows for a store, with optional filters.
 * Includes product, variant, and branch relations.
 */

import { prisma } from '@/features/core';
import { BATCH_PAGE_SIZE } from '@/features/product-expiry/constants';
import type {
  GetBatchesByStoreParams,
  GetBatchesByStoreResult,
} from '@/features/product-expiry/types';

export async function getBatchesByStoreData({
  storeId,
  filters = {},
}: GetBatchesByStoreParams): Promise<GetBatchesByStoreResult> {
  const { branchId, page = 1 } = filters;
  const skip = (page - 1) * BATCH_PAGE_SIZE;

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
              where: { deletedAt: null },
              select: { id: true, price: true, cost: true },
              orderBy: { createdAt: 'asc' as const },
              take: 1,
            },
          },
        },
        variant: true,
        branch: true,
        adjustments: {
          orderBy: { createdAt: 'desc' as const },
          // Who rejected or withdrew it, for the read-only view (bloque 4)
          include: { rejectedBy: { select: { displayName: true, username: true } } },
          take: 1,
        },
      },
      orderBy: [
        { expiryDate: 'asc' },
        { createdAt: 'desc' },
      ],
      take: BATCH_PAGE_SIZE,
      skip,
    }),
    prisma.productBatch.count({ where }),
  ]);

  return {
    batches,
    total,
    page,
    pageSize: BATCH_PAGE_SIZE,
  };
}
