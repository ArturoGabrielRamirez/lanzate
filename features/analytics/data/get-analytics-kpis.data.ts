/**
 * Get Analytics KPIs Data Function
 *
 * Fetches KPI aggregations for the current and prior periods in parallel.
 * Only reads from the database — contains no business logic.
 *
 * Returned numbers are plain JavaScript numbers (Decimal serialized via .toNumber()).
 */

import type { AnalyticsKpis, AnalyticsKpisResult } from '@/features/analytics/types';
import { prisma } from '@/lib/prisma';

interface GetAnalyticsKpisParams {
  storeId: string;
  dateFrom: Date;
  dateTo: Date;
  priorFrom: Date;
  priorTo: Date;
  branchId?: string;
}

/**
 * Builds an aggregate query for completed orders in a date range.
 * Returns total revenue sum and completed order count.
 */
async function queryCompletedOrdersAggregate(
  storeId: string,
  dateFrom: Date,
  dateTo: Date,
  branchId?: string,
) {
  return prisma.order.aggregate({
    where: {
      storeId,
      lifecycleStatus: 'COMPLETED',
      createdAt: { gte: dateFrom, lte: dateTo },
      ...(branchId ? { branchId } : {}),
    },
    _sum: { total: true },
    _count: { id: true },
  });
}

/**
 * Counts all non-cancelled orders in a date range (denominator for completion rate).
 */
async function queryNonCancelledCount(
  storeId: string,
  dateFrom: Date,
  dateTo: Date,
  branchId?: string,
) {
  return prisma.order.count({
    where: {
      storeId,
      lifecycleStatus: { not: 'CANCELLED' },
      createdAt: { gte: dateFrom, lte: dateTo },
      ...(branchId ? { branchId } : {}),
    },
  });
}

/**
 * Computes derived KPI values from raw aggregation results.
 */
function buildKpis(
  completedRevenue: number,
  completedCount: number,
  nonCancelledCount: number,
): AnalyticsKpis {
  const aov = completedCount > 0 ? completedRevenue / completedCount : 0;
  const completionRate = nonCancelledCount > 0 ? (completedCount / nonCancelledCount) * 100 : 0;

  return {
    revenue: completedRevenue,
    completedOrders: completedCount,
    aov,
    completionRate,
  };
}

/**
 * Fetches current and prior period KPIs via four parallel Prisma queries.
 *
 * @param params - storeId, resolved dateFrom/dateTo, priorFrom/priorTo, optional branchId
 * @returns AnalyticsKpisResult with current and prior period KPIs
 */
export async function getAnalyticsKpisData(
  params: GetAnalyticsKpisParams,
): Promise<AnalyticsKpisResult> {
  const { storeId, dateFrom, dateTo, priorFrom, priorTo, branchId } = params;

  const [currentCompleted, currentNonCancelled, priorCompleted, priorNonCancelled] =
    await Promise.all([
      queryCompletedOrdersAggregate(storeId, dateFrom, dateTo, branchId),
      queryNonCancelledCount(storeId, dateFrom, dateTo, branchId),
      queryCompletedOrdersAggregate(storeId, priorFrom, priorTo, branchId),
      queryNonCancelledCount(storeId, priorFrom, priorTo, branchId),
    ]);

  const currentRevenue = currentCompleted._sum.total?.toNumber() ?? 0;
  const currentCount = currentCompleted._count.id;
  const priorRevenue = priorCompleted._sum.total?.toNumber() ?? 0;
  const priorCount = priorCompleted._count.id;

  return {
    current: buildKpis(currentRevenue, currentCount, currentNonCancelled),
    prior: buildKpis(priorRevenue, priorCount, priorNonCancelled),
  };
}
