/**
 * Get Analytics Channel Breakdown Data Function
 *
 * Groups COMPLETED orders by sales channel (POS / STOREFRONT) and returns
 * order count and revenue per channel.
 *
 * Only reads from the database — contains no business logic.
 * All Decimal fields are serialized to number before returning.
 */

import type { AnalyticsChannelBreakdown } from '@/features/analytics/types';
import { prisma } from '@/lib/prisma';

interface GetAnalyticsChannelBreakdownParams {
  storeId: string;
  dateFrom: Date;
  dateTo: Date;
  branchId?: string;
}

/**
 * Fetches order count and revenue grouped by sales channel.
 * Filters to COMPLETED orders only in the specified date range.
 *
 * @param params - storeId, date range, optional branchId
 * @returns Channel breakdown rows with orderCount and revenue as numbers
 */
export async function getAnalyticsChannelBreakdownData(
  params: GetAnalyticsChannelBreakdownParams,
): Promise<AnalyticsChannelBreakdown[]> {
  const { storeId, dateFrom, dateTo, branchId } = params;

  const grouped = await prisma.order.groupBy({
    by: ['channel'],
    where: {
      storeId,
      lifecycleStatus: 'COMPLETED',
      createdAt: { gte: dateFrom, lte: dateTo },
      ...(branchId ? { branchId } : {}),
    },
    _count: { id: true },
    _sum: { total: true },
  });

  return grouped.map((g) => ({
    channel: g.channel,
    orderCount: g._count.id,
    revenue: g._sum.total?.toNumber() ?? 0,
  }));
}
