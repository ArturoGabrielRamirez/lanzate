import { Prisma, type OrderPaymentStatus } from '@prisma/client';

import { prisma } from '@/features/core';
import type { OpenOrdersSummary } from '@/features/product-expiry/types';
import { LIVE_RESERVATION_SQL } from '@/features/sales/utils/active-reservation';

/** How many orders the summary lists by number; the rest are only counted. */
const OPEN_ORDERS_SUMMARY_LIMIT = 5;

/**
 * Get Open Orders Summary Data
 *
 * What the activation wizard tells the person before they load lots (spec 4.1): the open orders that
 * have an item of this product and the units reserved for it today. Read only, no `tx`, no locks.
 *
 * Two queries:
 *  - orders: `lifecycle_status = 'OPEN'` (a QUOTE doesn't count) with at least one item of a variant of
 *    the product, any payment status. The total comes from a window COUNT over the same rows, so each
 *    order counts once (no join row per item). Selects only `sale_number` and `payment_status`: no client
 *    data and no amounts.
 *  - reservations: units held by live reservations (LIVE_RESERVATION_SQL, the same definition the sale
 *    uses) on those variants. Its own query on one table because that fragment has unprefixed columns.
 *
 * COUNT and SUM come back from `$queryRaw` as bigint: both go through Number() before leaving, or the
 * server action can't serialize them.
 */
export async function getOpenOrdersSummaryData(storeId: string, productId: string): Promise<OpenOrdersSummary> {
  const [orderRows, reservedRows] = await Promise.all([
    prisma.$queryRaw<{ sale_number: number; payment_status: OrderPaymentStatus; total: bigint | number }[]>(Prisma.sql`
      SELECT o.sale_number, o.payment_status, COUNT(*) OVER () AS total
      FROM orders o
      WHERE o.store_id = ${storeId}
        AND o.lifecycle_status = 'OPEN'
        AND EXISTS (
          SELECT 1
          FROM order_items oi
          WHERE oi.order_id = o.id
            AND oi.variant_id IN (SELECT v.id FROM product_variants v WHERE v.product_id = ${productId})
        )
      ORDER BY o.sale_number DESC
      LIMIT ${OPEN_ORDERS_SUMMARY_LIMIT}
    `),
    prisma.$queryRaw<{ reserved: bigint | number }[]>(Prisma.sql`
      SELECT COALESCE(SUM(quantity), 0) AS reserved
      FROM inventory_reservations
      WHERE ${LIVE_RESERVATION_SQL}
        AND variant_id IN (SELECT v.id FROM product_variants v WHERE v.product_id = ${productId})
    `),
  ]);

  return {
    count: orderRows.length > 0 ? Number(orderRows[0].total) : 0,
    reservedUnits: Number(reservedRows[0]?.reserved ?? 0),
    orders: orderRows.map((row) => ({ saleNumber: row.sale_number, paymentStatus: row.payment_status })),
  };
}
