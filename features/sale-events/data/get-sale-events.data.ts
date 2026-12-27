/**
 * Get Sale Events Data Function
 *
 * Fetches the sale events of a store with optional search and status filters
 * and sort order (newest first by default). With `page` and `pageSize` it returns
 * only that page plus the total count of matching events (admin list); without
 * them it returns every match and `total` is their length.
 * Includes full product and bundle relations for admin display.
 *
 * Also computes expiredEventIds: a Set of event IDs where at least one linked
 * targeted product — or picked variant — has an expired batch (quantity > 0,
 * expiryDate <= now) — only for the events returned. Uses 2 Prisma queries
 * (3 when paginated, for the count) — no N+1 sub-queries.
 */

import { prisma } from '@/features/core';
import { SALE_EVENT_ADMIN_INCLUDE, serializeSaleEventTargets } from '@/features/sale-events/data/sale-event-admin-include';
import type { GetSaleEventsResult, SaleEventSort, SaleEventWithProducts } from '@/features/sale-events/types';
import { type SaleEventStatus } from '@/features/sale-events/types';

import type { Prisma } from '@prisma/client';

/** Ties fall back to the newest first, so the order is stable between renders. */
const ORDER_BY: Record<SaleEventSort, Prisma.SaleEventOrderByWithRelationInput[]> = {
  'createdAt-desc': [{ createdAt: 'desc' }],
  'startAt-asc': [{ startAt: 'asc' }, { createdAt: 'desc' }],
  'endAt-asc': [{ endAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
  'name-asc': [{ name: 'asc' }, { createdAt: 'desc' }],
};

export async function getSaleEventsData(
  storeId: string,
  filters?: {
    search?: string;
    status?: SaleEventStatus;
    sort?: SaleEventSort;
    page?: number;
    pageSize?: number;
  },
): Promise<GetSaleEventsResult> {
  const where: Prisma.SaleEventWhereInput = {
    storeId,
    ...(filters?.search && {
      name: { contains: filters.search, mode: 'insensitive' },
    }),
    ...(filters?.status && { status: filters.status }),
  };
  const page = filters?.page;
  const pageSize = filters?.pageSize;
  const pagination = page !== undefined && pageSize !== undefined ? { skip: (page - 1) * pageSize, take: pageSize } : null;

  // Query 1: fetch events with whole products, picked variants and bundle
  const [rawEvents, count] = await Promise.all([
    prisma.saleEvent.findMany({
      where,
      include: SALE_EVENT_ADMIN_INCLUDE,
      orderBy: ORDER_BY[filters?.sort ?? 'createdAt-desc'],
      ...pagination,
    }),
    pagination ? prisma.saleEvent.count({ where }) : Promise.resolve(null),
  ]);

  // Serialize Decimal prices to numbers for client component compatibility
  const events = rawEvents.map(serializeSaleEventTargets) as unknown as SaleEventWithProducts[];

  // Query 2: fetch products/variants that have at least one expired batch
  // Pattern reused from features/product-expiry/data/get-expiry-alert-count.data.ts
  const expiredBatches = await prisma.productBatch.findMany({
    where: {
      storeId,
      quantity: { gt: 0 },
      expiryDate: { lte: new Date() },
    },
    select: { productId: true, variantId: true },
  });

  // Build expired ID sets in memory (O(n) — no per-event sub-queries)
  const expiredProductIds = new Set(expiredBatches.map((b) => b.productId));
  const expiredVariantIds = new Set(expiredBatches.flatMap((b) => (b.variantId ? [b.variantId] : [])));

  // Whole products look at every batch of the product; picked variants only at
  // their own batches (point 10)
  const expiredEventIds = new Set<string>();
  for (const event of events) {
    const hasExpired =
      event.saleEventProducts.some((sep) => expiredProductIds.has(sep.product.id)) ||
      event.saleEventVariants.some((sev) => expiredVariantIds.has(sev.variantId));
    if (hasExpired) {
      expiredEventIds.add(event.id);
    }
  }

  return { events, expiredEventIds, total: count ?? events.length };
}
