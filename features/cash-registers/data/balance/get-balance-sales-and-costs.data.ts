import { Prisma } from '@prisma/client';

import type { BalanceDataQuery, BalanceSalesAndCosts } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/** A SUM from `$queryRaw` arrives as a Prisma Decimal (or null without rows). */
function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'object' && 'toNumber' in value) return (value as { toNumber: () => number }).toNumber();
  return Number(value);
}

/**
 * Get Balance Sales And Costs Data
 *
 * The sales side of the balance "resultado" (S10, spec §4.14), over the same
 * orders the Analíticas revenue uses: the store's COMPLETED orders created in
 * the period (`createdAt`), filtered by branch. Four sums, no rows:
 * - sales: Σ total and Σ tax;
 * - their succeeded refunds, and the tax part of each one, proportional to its
 *   order's tax (`amount × tax_total / total`), so "sin impuestos" holds after
 *   refunding too;
 * - cost of goods sold: Σ quantity × `cost_snapshot` of their lines, and
 *   whether any line had no real cost (`cost_snapshot_is_estimate`, or no
 *   snapshot at all: those add nothing and warn);
 * - what went back to stock: Σ quantity × `cost_snapshot` of the refunded
 *   lines sent back to stock (`return_to_stock`) of a succeeded refund.
 *
 * The register and cashier filters don't apply: an order belongs to a branch,
 * not to a register (it can be paid across several shifts).
 *
 * Read-only, no lock.
 */
export async function getBalanceSalesAndCostsData(query: BalanceDataQuery): Promise<BalanceSalesAndCosts> {
  const branchFilter = query.branchId ? Prisma.sql` AND o.branch_id = ${query.branchId}` : Prisma.empty;
  const ordersFilter = Prisma.sql`
    o.store_id = ${query.storeId}
    AND o.lifecycle_status = 'COMPLETED'
    AND o.created_at >= ${query.from}
    AND o.created_at <= ${query.to}${branchFilter}
  `;

  const [sales, refunds, sold, restocked] = await Promise.all([
    prisma.$queryRaw<{ gross: unknown; tax: unknown }[]>(Prisma.sql`
      SELECT COALESCE(SUM(o.total), 0) AS gross, COALESCE(SUM(o.tax_total), 0) AS tax
      FROM "orders" o
      WHERE ${ordersFilter}
    `),
    prisma.$queryRaw<{ gross: unknown; tax: unknown }[]>(Prisma.sql`
      SELECT
        COALESCE(SUM(r.amount), 0) AS gross,
        COALESCE(SUM(CASE WHEN o.total > 0 THEN r.amount * o.tax_total / o.total ELSE 0 END), 0) AS tax
      FROM "order_refunds" r
      JOIN "orders" o ON o.id = r.order_id
      WHERE r.status = 'SUCCEEDED' AND ${ordersFilter}
    `),
    prisma.$queryRaw<{ cost: unknown; has_estimate: boolean | null }[]>(Prisma.sql`
      SELECT
        COALESCE(SUM(oi.quantity * oi.cost_snapshot), 0) AS cost,
        BOOL_OR(oi.cost_snapshot IS NULL OR oi.cost_snapshot_is_estimate) AS has_estimate
      FROM "order_items" oi
      JOIN "orders" o ON o.id = oi.order_id
      WHERE ${ordersFilter}
    `),
    prisma.$queryRaw<{ cost: unknown }[]>(Prisma.sql`
      SELECT COALESCE(SUM(ri.quantity * oi.cost_snapshot), 0) AS cost
      FROM "order_refund_items" ri
      JOIN "order_refunds" r ON r.id = ri.order_refund_id
      JOIN "order_items" oi ON oi.id = ri.order_item_id
      JOIN "orders" o ON o.id = oi.order_id
      WHERE r.status = 'SUCCEEDED' AND ri.return_to_stock = true AND ${ordersFilter}
    `),
  ]);

  return {
    salesGross: toNumber(sales[0]?.gross),
    salesTax: toNumber(sales[0]?.tax),
    refundsGross: toNumber(refunds[0]?.gross),
    refundsTax: Math.round(toNumber(refunds[0]?.tax) * 100) / 100,
    soldCost: toNumber(sold[0]?.cost),
    restockedCost: toNumber(restocked[0]?.cost),
    hasEstimatedCosts: sold[0]?.has_estimate === true,
  };
}
