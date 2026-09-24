/**
 * Get Stats For AI Data Function
 *
 * Computes key business metrics for the Lanzatito AI assistant's get_stats tool.
 * All metrics are scoped to the given store and use OPEN or COMPLETED orders only
 * (QUOTE and CANCELLED orders are excluded from revenue calculations).
 *
 * Metrics returned:
 * - Revenue last 30 days
 * - Total order count last 30 days
 * - Top 3–5 products by units sold last 30 days
 * - Percentage change in revenue vs the prior 30-day period
 *
 * @param storeId - The store to compute stats for
 * @returns Business metrics object
 */
import { OrderLifecycleStatus } from '@prisma/client';

import { prisma } from '@/lib/prisma';

export interface AiTopProduct {
  productId: string;
  name: string;
  unitsSold: number;
}

export interface AiStoreStats {
  revenueLast30Days: number;
  orderCountLast30Days: number;
  topProducts: AiTopProduct[];
  revenueChangePercent: number | null;
}

export async function getStatsForAiData(
  storeId: string
): Promise<AiStoreStats> {
  const now = new Date();

  // Current period: last 30 days
  const periodStart = new Date(now);
  periodStart.setDate(periodStart.getDate() - 30);

  // Prior period: 30–60 days ago
  const priorPeriodStart = new Date(now);
  priorPeriodStart.setDate(priorPeriodStart.getDate() - 60);

  // Countable order statuses (exclude QUOTE and CANCELLED)
  const countableStatuses: OrderLifecycleStatus[] = [
    OrderLifecycleStatus.OPEN,
    OrderLifecycleStatus.COMPLETED,
  ];

  // Fetch current period orders and prior period revenue in parallel
  const [currentOrders, priorOrders] = await Promise.all([
    prisma.order.findMany({
      where: {
        storeId,
        lifecycleStatus: { in: countableStatuses },
        createdAt: { gte: periodStart },
      },
      select: {
        id: true,
        total: true,
        items: {
          select: {
            productId: true,
            productNameSnapshot: true,
            quantity: true,
          },
        },
      },
    }),
    prisma.order.findMany({
      where: {
        storeId,
        lifecycleStatus: { in: countableStatuses },
        createdAt: { gte: priorPeriodStart, lt: periodStart },
      },
      select: { total: true },
    }),
  ]);

  // Revenue and order count for the current period
  const revenueLast30Days = currentOrders.reduce(
    (sum, order) => sum + order.total.toNumber(),
    0
  );
  const orderCountLast30Days = currentOrders.length;

  // Revenue for the prior period
  const revenuePrior30Days = priorOrders.reduce(
    (sum, order) => sum + order.total.toNumber(),
    0
  );

  // Percentage change vs prior period (null if no prior revenue)
  let revenueChangePercent: number | null = null;
  if (revenuePrior30Days > 0) {
    revenueChangePercent = Math.round(
      ((revenueLast30Days - revenuePrior30Days) / revenuePrior30Days) * 100
    );
  }

  // Aggregate units sold per product across all current-period order items
  const productTotals = new Map<string, { name: string; unitsSold: number }>();
  for (const order of currentOrders) {
    for (const item of order.items) {
      const existing = productTotals.get(item.productId);
      if (existing) {
        existing.unitsSold += item.quantity;
      } else {
        productTotals.set(item.productId, {
          name: item.productNameSnapshot,
          unitsSold: item.quantity,
        });
      }
    }
  }

  // Sort by units sold descending and take the top 5
  const topProducts: AiTopProduct[] = Array.from(productTotals.entries())
    .map(([productId, data]) => ({ productId, ...data }))
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 5);

  return {
    revenueLast30Days,
    orderCountLast30Days,
    topProducts,
    revenueChangePercent,
  };
}
