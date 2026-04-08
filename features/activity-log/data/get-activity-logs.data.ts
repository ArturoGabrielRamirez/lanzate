/**
 * Get Activity Logs Data Function
 *
 * Queries the ActivityLog table for a given store with optional filters
 * and cursor-based pagination. Returns entries with user relation included.
 *
 * @param input - storeId, optional filters (entityType, dateFrom, dateTo), pagination params
 * @returns Paginated activity log entries with a nextCursor for load-more
 *
 * @example
 * const result = await getActivityLogsData({
 *   storeId: 'store-123',
 *   limit: 25,
 *   entityType: 'ORDER',
 *   dateFrom: '2024-01-01',
 *   dateTo: '2024-01-31',
 * });
 */

import type { GetActivityLogsInput, GetActivityLogsResult } from '@/features/activity-log/types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function getActivityLogsData(
  input: GetActivityLogsInput
): Promise<GetActivityLogsResult> {
  const { storeId, entityType, dateFrom, dateTo, limit, cursor } = input;

  // Build where clause — always scoped to the store
  const where: Prisma.ActivityLogWhereInput = { storeId };

  // Apply entityType filter when a non-empty string is provided
  if (entityType && entityType.length > 0) {
    where.entityType = entityType;
  }

  // Apply date range filters when ISO date strings are provided
  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) {
      where.createdAt.gte = new Date(dateFrom);
    }
    if (dateTo) {
      where.createdAt.lte = new Date(dateTo);
    }
  }

  // Fetch limit + 1 items to detect whether a next page exists
  const items = await prisma.activityLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
    skip: cursor ? 1 : 0,
    cursor: cursor ? { id: cursor } : undefined,
    include: {
      user: {
        select: {
          email: true,
          username: true,
        },
      },
    },
  });

  // Determine next cursor: if we got more items than the limit, there is a next page
  let nextCursor: string | null = null;

  if (items.length > limit) {
    items.pop();
    nextCursor = items[items.length - 1].id;
  }

  return {
    entries: items,
    nextCursor,
  };
}
