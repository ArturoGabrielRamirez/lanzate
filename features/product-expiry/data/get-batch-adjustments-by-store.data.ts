/**
 * Get Batch Adjustments By Store Data Function
 *
 * Returns paginated BatchAdjustment rows for a store (all statuses/types,
 * unless filtered), with enough batch/reporter/approver context to render a
 * report row without a second fetch. Powers both the "last 5 reports" dialog
 * (pageSize: 5) and the full /products/expiry/reports table — same query,
 * different page size.
 *
 * Unlike get-batches-by-store.data.ts (where `status` is a derived field
 * filtered in-memory after pagination), `status` and `type` are real
 * BatchAdjustment columns, so they're filtered directly in the Prisma `where`.
 */

import { prisma } from '@/features/core';
import { BATCH_ADJUSTMENT_PAGE_SIZE } from '@/features/product-expiry/constants';
import type {
  ExpiryReportsSort,
  GetBatchAdjustmentsByStoreParams,
  GetBatchAdjustmentsByStoreResult,
} from '@/features/product-expiry/types';

import type { Prisma } from '@prisma/client';

/** Ties (same loss, or reports without a loss amount) fall back to the newest first. */
const ORDER_BY: Record<ExpiryReportsSort, Prisma.BatchAdjustmentOrderByWithRelationInput[]> = {
  'createdAt-desc': [{ createdAt: 'desc' }],
  'createdAt-asc': [{ createdAt: 'asc' }],
  'costAmount-desc': [{ costAmount: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
};

export async function getBatchAdjustmentsByStoreData({
  storeId,
  filters = {},
}: GetBatchAdjustmentsByStoreParams): Promise<GetBatchAdjustmentsByStoreResult> {
  const { status, type, branchId, batchId, search, sort = 'createdAt-desc', page = 1, pageSize = BATCH_ADJUSTMENT_PAGE_SIZE } = filters;
  const query = search?.trim();
  const skip = (page - 1) * pageSize;

  const where = {
    batch: {
      storeId,
      ...(branchId ? { branchId } : {}),
      ...(query
        ? {
            OR: [
              { product: { name: { contains: query, mode: 'insensitive' as const } } },
              { batchCode: { contains: query, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    },
    ...(status ? { status } : {}),
    ...(type ? { type } : {}),
    ...(batchId ? { batchId } : {}),
  };

  const [adjustments, total] = await Promise.all([
    prisma.batchAdjustment.findMany({
      where,
      include: {
        batch: {
          include: {
            branch: true,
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
          },
        },
        reportedBy: { select: { id: true, username: true, displayName: true } },
        approvedBy: { select: { id: true, username: true, displayName: true } },
        rejectedBy: { select: { id: true, username: true, displayName: true } },
      },
      orderBy: ORDER_BY[sort] ?? ORDER_BY['createdAt-desc'],
      take: pageSize,
      skip,
    }),
    prisma.batchAdjustment.count({ where }),
  ]);

  return {
    adjustments,
    total,
    page,
    pageSize,
  };
}
