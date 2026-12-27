/**
 * Unit tests for getSaleEventsData — expiredEventIds computation.
 *
 * Tests that the function:
 * 1. Returns expiredEventIds as a Set<string>
 * 2. Includes an event ID when its products have expired batches
 * 3. Excludes an event ID when its products have no expired batches
 * 4. Excludes ALL_STORE events (no linked products) when there are no expired batches
 * 5. Includes an event whose picked variant has an expired batch
 * 6. Excludes it when only a sibling variant of the same product has one
 *
 * Prisma is mocked via mock.module so no real DB connection is required.
 */

import { beforeEach, describe, expect, it, mock, vi } from 'bun:test';

// ─── Mock @/features/core (prisma) ───────────────────────────────────────────

const mockSaleEventFindMany = vi.fn();
const mockProductBatchFindMany = vi.fn();

mock.module('@/features/core', () => ({
  prisma: {
    saleEvent: { findMany: (...args: unknown[]) => mockSaleEventFindMany(...args) },
    productBatch: { findMany: (...args: unknown[]) => mockProductBatchFindMany(...args) },
  },
}));

// ─── Import after mock ────────────────────────────────────────────────────────
// Dynamic: a static import is hoisted above mock.module and would load the real
// prisma client (and Supabase) first

const { getSaleEventsData } = await import('@/features/sale-events/data/get-sale-events.data');

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STORE_ID = 'store-001';

function makeProduct(id: string) {
  return { id, name: `Product ${id}`, storeId: STORE_ID, variants: [] };
}

/** A picked variant of a campaign (point 10), with the product it belongs to. */
function makeEventVariant(variantId: string, productId: string) {
  return {
    id: `sev-${variantId}`,
    variantId,
    variant: {
      id: variantId,
      sku: `SKU-${variantId}`,
      price: { toNumber: () => 10 },
      attributeValues: [],
      productId,
      product: { id: productId, name: `Product ${productId}`, variants: [] },
    },
  };
}

function makeEvent(id: string, productIds: string[] = [], variants: Array<{ variantId: string; productId: string }> = []) {
  return {
    id,
    name: `Event ${id}`,
    storeId: STORE_ID,
    status: 'ACTIVE',
    scope: productIds.length > 0 || variants.length > 0 ? 'SPECIFIC_PRODUCTS' : 'ALL_STORE',
    discountType: 'PERCENTAGE',
    value: { toNumber: () => 10 },
    startAt: new Date(),
    endAt: null,
    bundleId: null,
    bundle: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    saleEventProducts: productIds.map((pid) => ({
      id: `sep-${pid}`,
      saleEventId: id,
      productId: pid,
      product: makeProduct(pid),
    })),
    saleEventVariants: variants.map((v) => makeEventVariant(v.variantId, v.productId)),
  };
}

function makeExpiredBatch(productId: string, variantId: string | null = null) {
  return { productId, variantId };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('getSaleEventsData — expiredEventIds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSaleEventFindMany.mockResolvedValue([]);
    mockProductBatchFindMany.mockResolvedValue([]);
  });

  it('1 — returns expiredEventIds as a Set<string>', async () => {
    mockSaleEventFindMany.mockResolvedValue([makeEvent('event-001', ['product-A'])]);
    mockProductBatchFindMany.mockResolvedValue([makeExpiredBatch('product-A')]);

    const result = await getSaleEventsData(STORE_ID);

    expect(result.expiredEventIds).toBeInstanceOf(Set);
  });

  it('2 — event with an expired product appears in expiredEventIds', async () => {
    const event = makeEvent('event-002', ['product-B', 'product-C']);
    mockSaleEventFindMany.mockResolvedValue([event]);
    // product-B has an expired batch; product-C does not
    mockProductBatchFindMany.mockResolvedValue([makeExpiredBatch('product-B')]);

    const result = await getSaleEventsData(STORE_ID);

    expect(result.expiredEventIds.has('event-002')).toBe(true);
  });

  it('3 — event with no expired product batches does NOT appear in expiredEventIds', async () => {
    const event = makeEvent('event-003', ['product-D']);
    mockSaleEventFindMany.mockResolvedValue([event]);
    // No expired batches at all
    mockProductBatchFindMany.mockResolvedValue([]);

    const result = await getSaleEventsData(STORE_ID);

    expect(result.expiredEventIds.has('event-003')).toBe(false);
  });

  it('4 — ALL_STORE event (no linked products) is excluded when there are no expired batches', async () => {
    const allStoreEvent = makeEvent('event-004'); // scope ALL_STORE, no products
    mockSaleEventFindMany.mockResolvedValue([allStoreEvent]);
    // Even with expired batches in the store, ALL_STORE events have no saleEventProducts to match
    mockProductBatchFindMany.mockResolvedValue([makeExpiredBatch('product-X')]);

    const result = await getSaleEventsData(STORE_ID);

    expect(result.expiredEventIds.has('event-004')).toBe(false);
  });

  // Picked variants (point 10) only look at their own batches, not at the rest of their product
  it('5 — event with a picked variant that has an expired batch appears in expiredEventIds', async () => {
    const event = makeEvent('event-005', [], [{ variantId: 'variant-1', productId: 'product-E' }]);
    mockSaleEventFindMany.mockResolvedValue([event]);
    mockProductBatchFindMany.mockResolvedValue([makeExpiredBatch('product-E', 'variant-1')]);

    const result = await getSaleEventsData(STORE_ID);

    expect(result.expiredEventIds.has('event-005')).toBe(true);
  });

  it('6 — event with a picked variant does NOT appear when only a sibling variant has the expired batch', async () => {
    const event = makeEvent('event-006', [], [{ variantId: 'variant-1', productId: 'product-F' }]);
    mockSaleEventFindMany.mockResolvedValue([event]);
    mockProductBatchFindMany.mockResolvedValue([makeExpiredBatch('product-F', 'variant-2')]);

    const result = await getSaleEventsData(STORE_ID);

    expect(result.expiredEventIds.has('event-006')).toBe(false);
  });
});
