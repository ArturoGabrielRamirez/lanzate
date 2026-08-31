/**
 * Get Analytics Chart Data Function
 *
 * Returns time-bucketed revenue series for the sales trend chart.
 * Uses Prisma $queryRaw with PostgreSQL DATE_TRUNC for accurate
 * date bucketing by day, week, or month.
 *
 * Only reads from the database — contains no business logic.
 * All Decimal fields are serialized to number before returning.
 */

import type { AnalyticsChartBucket } from '@/features/analytics/types';
import { prisma } from '@/lib/prisma';

import { Prisma } from '@prisma/client';

interface GetAnalyticsChartParams {
  storeId: string;
  dateFrom: Date;
  dateTo: Date;
  branchId?: string;
  granularity: 'day' | 'week' | 'month';
}

/**
 * Raw row returned by the $queryRaw DATE_TRUNC query.
 */
interface RawChartRow {
  bucket: Date;
  revenue: unknown; // PostgreSQL SUM returns numeric; Prisma returns Decimal or BigInt
}

/**
 * Fetches revenue grouped by the requested time granularity.
 * Filters to COMPLETED orders only.
 *
 * @param params - storeId, date range, optional branchId, and granularity
 * @returns Array of chart buckets sorted ascending by bucket date
 */
export async function getAnalyticsChartData(
  params: GetAnalyticsChartParams,
): Promise<AnalyticsChartBucket[]> {
  const { storeId, dateFrom, dateTo, branchId, granularity } = params;

  const truncUnit = granularity === 'week' ? 'week' : granularity === 'month' ? 'month' : 'day';

  // Conditionally add branchId filter
  const rows: RawChartRow[] = branchId
    ? await prisma.$queryRaw<RawChartRow[]>(
        Prisma.sql`
          SELECT
            DATE_TRUNC(${truncUnit}, created_at) AS bucket,
            COALESCE(SUM(total), 0) AS revenue
          FROM "orders"
          WHERE store_id = ${storeId}
            AND branch_id = ${branchId}
            AND lifecycle_status = 'COMPLETED'
            AND created_at >= ${dateFrom}
            AND created_at <= ${dateTo}
          GROUP BY bucket
          ORDER BY bucket ASC
        `,
      )
    : await prisma.$queryRaw<RawChartRow[]>(
        Prisma.sql`
          SELECT
            DATE_TRUNC(${truncUnit}, created_at) AS bucket,
            COALESCE(SUM(total), 0) AS revenue
          FROM "orders"
          WHERE store_id = ${storeId}
            AND lifecycle_status = 'COMPLETED'
            AND created_at >= ${dateFrom}
            AND created_at <= ${dateTo}
          GROUP BY bucket
          ORDER BY bucket ASC
        `,
      );

  return rows.map((row) => ({
    bucket: row.bucket instanceof Date ? row.bucket.toISOString() : String(row.bucket),
    revenue:
      typeof row.revenue === 'object' && row.revenue !== null && 'toNumber' in row.revenue
        ? (row.revenue as { toNumber: () => number }).toNumber()
        : Number(row.revenue),
  }));
}
