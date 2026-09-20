/**
 * Get Sale Events Data Function
 *
 * Fetches all sale events for a store with optional search and status filters.
 * Includes full product and bundle relations for admin display.
 *
 * Also computes expiredEventIds: a Set of event IDs where at least one linked
 * product has an expired batch (quantity > 0, expiryDate <= now). Uses exactly
 * 2 Prisma queries — no N+1 sub-queries.
 */

import { prisma } from '@/features/core';
import type { SaleEventWithProducts } from '@/features/sale-events/types';
import { SaleEventStatus } from '@/features/sale-events/types';

export interface GetSaleEventsResult {
  events: SaleEventWithProducts[];
  expiredEventIds: Set<string>;
}

export async function getSaleEventsData(
  storeId: string,
  filters?: { search?: string; status?: SaleEventStatus },
): Promise<GetSaleEventsResult> {
  // Query 1: fetch events with product and bundle relations
  const rawEvents = await prisma.saleEvent.findMany({
    where: {
      storeId,
      ...(filters?.search && {
        name: { contains: filters.search, mode: 'insensitive' },
      }),
      ...(filters?.status && { status: filters.status }),
    },
    include: {
      saleEventProducts: {
        include: {
          product: {
            include: {
              variants: { select: { price: true } },
            },
          },
        },
      },
      bundle: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  // Serialize Decimal prices to numbers for client component compatibility
  const events = rawEvents.map((event) => ({
    ...event,
    saleEventProducts: event.saleEventProducts.map((sep) => ({
      ...sep,
      product: {
        ...sep.product,
        variants: sep.product.variants.map((v) => ({ price: v.price.toNumber() })),
      },
    })),
  })) as unknown as SaleEventWithProducts[];

  // Query 2: fetch IDs of products that have at least one expired batch
  // Pattern reused from features/product-expiry/data/get-expiry-alert-count.data.ts
  const expiredBatches = await prisma.productBatch.findMany({
    where: {
      storeId,
      quantity: { gt: 0 },
      expiryDate: { lte: new Date() },
    },
    select: { productId: true },
  });

  // Build expired product ID set in memory (O(n) — no per-event sub-queries)
  const expiredProductIds = new Set(expiredBatches.map((b) => b.productId));

  // Cross-reference with event products to find which events have expired items
  const expiredEventIds = new Set<string>();
  for (const event of events) {
    const hasExpired = event.saleEventProducts.some((sep) =>
      expiredProductIds.has(sep.product.id),
    );
    if (hasExpired) {
      expiredEventIds.add(event.id);
    }
  }

  return { events, expiredEventIds };
}
