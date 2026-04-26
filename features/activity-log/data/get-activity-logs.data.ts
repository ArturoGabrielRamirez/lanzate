/**
 * Get Activity Logs Data Function
 *
 * Queries the ActivityLog table for a given store with optional filters
 * and offset-based pagination. Returns entries with user relation included
 * plus the total count of matching entries for pagination controls.
 *
 * @param input - storeId, optional filters (search, entityType, dateFrom, dateTo), page, pageSize
 * @returns Paginated activity log entries with total count
 *
 * @example
 * const result = await getActivityLogsData({
 *   storeId: 'store-123',
 *   page: 1,
 *   pageSize: 20,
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
  const { storeId, search, entityType, dateFrom, dateTo, page, pageSize } = input;

  // Build where clause — always scoped to the store
  const where: Prisma.ActivityLogWhereInput = { storeId };

  // Apply text search across action label and details
  if (search && search.length > 0) {
    where.OR = [
      { action: { contains: search, mode: 'insensitive' } },
      { details: { contains: search, mode: 'insensitive' } },
      { entityId: { contains: search, mode: 'insensitive' } },
    ];
  }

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

  const skip = (page - 1) * pageSize;

  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
      include: {
        user: {
          select: {
            email: true,
            username: true,
          },
        },
      },
    }),
    prisma.activityLog.count({ where }),
  ]);

  return {
    entries: items,
    total,
  };
}
