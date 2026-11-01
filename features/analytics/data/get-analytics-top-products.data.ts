/**
 * Get Analytics Top Products Data Function
 *
 * Extends the two-step groupBy pattern from get-top-products-by-store.data.ts
 * to support date range, branchId, and revenue aggregation.
 *
 * Only reads from the database — contains no business logic.
 * All Decimal fields are serialized to number before returning.
 */

import { ANALYTICS_TOP_PRODUCTS_LIMIT } from '@/features/analytics/constants/analytics-top-products.constants';
import type { AnalyticsTopProduct, GetAnalyticsTopProductsParams } from '@/features/analytics/types';
import { prisma } from '@/lib/prisma';

/**
 * Fetches the top 10 products by revenue within the specified date range.
 * Uses a two-step approach: first aggregate OrderItem by productId,
 * then look up product details.
 *
 * Revenue is derived from lineTotal (quantity * unit price after discounts),
 * which gives an accurate per-line total without double-counting.
 *
 * @param params - storeId, date range, optional branchId
 * @returns Top 10 products sorted by revenue descending
 */
export async function getAnalyticsTopProductsData(
  params: GetAnalyticsTopProductsParams,
): Promise<AnalyticsTopProduct[]> {
  const { storeId, dateFrom, dateTo, branchId } = params;

  // Step 1: Aggregate order items grouped by productId
  const grouped = await prisma.orderItem.groupBy({
    by: ['productId'],
    where: {
      order: {
        storeId,
        lifecycleStatus: 'COMPLETED',
        createdAt: { gte: dateFrom, lte: dateTo },
        ...(branchId ? { branchId } : {}),
      },
    },
    _sum: {
      quantity: true,
      lineTotal: true,
    },
    orderBy: {
      _sum: { lineTotal: 'desc' },
    },
    take: ANALYTICS_TOP_PRODUCTS_LIMIT,
  });

  if (grouped.length === 0) return [];

  // Step 2: Fetch product details for the aggregated product IDs
  const productIds = grouped.map((g) => g.productId);

  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: { images: { orderBy: { position: 'asc' }, take: 1 } },
  });

  const productMap = new Map(products.map((p) => [p.id, p]));

  const result: AnalyticsTopProduct[] = [];

  for (const g of grouped) {
    const product = productMap.get(g.productId);
    if (!product) continue;

    result.push({
      productId: g.productId,
      productName: product.name,
      imageUrl: product.images[0]?.url ?? null,
      totalUnits: g._sum.quantity ?? 0,
      totalRevenue: g._sum.lineTotal?.toNumber() ?? 0,
    });
  }

  return result;
}
