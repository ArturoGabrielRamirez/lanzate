/**
 * Get Activity Logs Data Function
 *
 * Queries the ActivityLog table with optional filters and offset-based pagination.
 * Supports two query scopes:
 *
 * Store scope (existing behavior — backward-compatible):
 *   Pass `storeId` to retrieve the activity log for a specific store.
 *
 * User scope:
 *   Pass `userId` to retrieve the activity log for a specific user.
 *
 * Returns entries with user relation included plus the total count of matching
 * entries for pagination controls.
 *
 * @param input - scope (storeId or userId), optional filters, page, pageSize
 * @returns Paginated activity log entries with total count
 *
 * @example
 * // Store scope (existing callers — unchanged)
 * const result = await getActivityLogsData({
 *   storeId: 'store-123',
 *   page: 1,
 *   pageSize: 20,
 * });
 *
 */

import { attachEntityNamesData } from '@/features/activity-log/data/attach-entity-names.data';
import type { GetActivityLogsInput, GetActivityLogsResult } from '@/features/activity-log/types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function getActivityLogsData(
  input: GetActivityLogsInput
): Promise<GetActivityLogsResult> {
  const { storeId, userId, search, entityType, dateFrom, dateTo, page, pageSize } = input;

  // Build where clause — scoped to store or user
  const where: Prisma.ActivityLogWhereInput = {};

  if (storeId) {
    where.storeId = storeId;
  }

  if (userId) {
    where.userId = userId;
  }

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
            isAnonymized: true,
          },
        },
      },
    }),
    prisma.activityLog.count({ where }),
  ]);

  const entries = await attachEntityNamesData(items);

  return {
    entries,
    total,
  };
}
