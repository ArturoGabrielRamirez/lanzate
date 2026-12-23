/**
 * Product Expiry Data Functions Tests
 *
 * Tests for getProductsWithExpiryTrackingData and getProductsWithoutExpiryTrackingData.
 * Prisma client is mocked — no real database connection required.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

// ─── Mock prisma before any imports that use it ──────────────────────────────

const mockFindMany = mock(async () => [] as unknown[]);
const mockCount = mock(async () => 0);
// getProductsWithExpiryTrackingData also asks for the stock ↔ lots gaps (getStockLotGapsData):
// stock rows and the lots grouped by variant × branch. No rows = no gaps.
const mockStockRows = mock(async () => [] as unknown[]);
const mockLotGroups = mock(async () => [] as unknown[]);

mock.module('@/lib/prisma', () => ({
  prisma: {
    product: {
      findMany: mockFindMany,
      count: mockCount,
    },
    variantInventory: {
      findMany: mockStockRows,
    },
    productBatch: {
      groupBy: mockLotGroups,
    },
    branch: {
      findMany: mock(async () => []),
    },
    storeAlertSettings: {
      findUnique: mock(async () => null),
    },
  },
}));

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('getProductsWithExpiryTrackingData', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
    mockFindMany.mockResolvedValue([]);
  });

  it('queries only products where tracksExpiry is true for the given storeId', async () => {
    const { getProductsWithExpiryTrackingData } = await import(
      '@/features/product-expiry/data/get-products-with-expiry-tracking.data'
    );

    await getProductsWithExpiryTrackingData('store-abc');

    expect(mockFindMany).toHaveBeenCalledTimes(1);
    const callArgs = mockFindMany.mock.calls[0] as unknown as [{ where: Record<string, unknown> }];
    expect(callArgs[0].where).toMatchObject({ storeId: 'store-abc', tracksExpiry: true });
  });

  it('returns a TrackedProductRow array with aggregated worst-case status per product', async () => {
    const now = new Date();
    const pastDate = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
    const futureDate = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    mockFindMany.mockResolvedValue([
      {
        id: 'prod-1',
        name: 'Leche',
        expiryAlertDaysOverride: null,
        // The product's variants come with their sku and attribute values, for the variant column
        variants: [
          {
            id: 'var-1',
            sku: 'LECHE-1L',
            attributeValues: [{ attributeValue: { value: '1 L', attribute: { name: 'Tamaño' } } }],
          },
        ],
        productBatches: [
          {
            id: 'batch-1',
            batchCode: 'LOT-A',
            quantity: 5,
            expiryDate: pastDate,
            branch: { name: 'Sucursal Norte' },
            product: { variants: [] },
            variant: null,
            adjustments: [],
          },
          {
            id: 'batch-2',
            batchCode: 'LOT-B',
            quantity: 10,
            expiryDate: futureDate,
            branch: { name: 'Sucursal Sur' },
            product: { variants: [] },
            variant: null,
            adjustments: [],
          },
        ],
      },
    ]);

    const { getProductsWithExpiryTrackingData } = await import(
      '@/features/product-expiry/data/get-products-with-expiry-tracking.data'
    );

    const result = await getProductsWithExpiryTrackingData('store-abc');

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('prod-1');
    expect(result[0].name).toBe('Leche');
    expect(result[0].activeBatchCount).toBe(2);
    expect(result[0].worstStatus).toBe('EXPIRED');
    expect(result[0].batches).toHaveLength(2);
    expect(result[0].batches[0].expiryStatus).toBe('EXPIRED');
    expect(result[0].batches[1].expiryStatus).toBe('OK');
    // Variants are flattened to sku plus readable attribute values
    expect(result[0].variants).toEqual([
      { id: 'var-1', sku: 'LECHE-1L', attributeValues: [{ value: '1 L', attribute: { name: 'Tamaño' } }] },
    ]);
  });
});

describe('getProductsWithoutExpiryTrackingData', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
    mockFindMany.mockResolvedValue([]);
  });

  it('queries only products where tracksExpiry is false for the given storeId', async () => {
    const { getProductsWithoutExpiryTrackingData } = await import(
      '@/features/product-expiry/data/get-products-without-expiry-tracking.data'
    );

    await getProductsWithoutExpiryTrackingData('store-xyz');

    expect(mockFindMany).toHaveBeenCalledTimes(1);
    const callArgs = mockFindMany.mock.calls[0] as unknown as [{ where: Record<string, unknown> }];
    expect(callArgs[0].where).toMatchObject({ storeId: 'store-xyz', tracksExpiry: false });
  });

  it('returns id, name and status for each untracked product', async () => {
    mockFindMany.mockResolvedValue([
      { id: 'prod-2', name: 'Yogur', status: 'ACTIVE' },
      { id: 'prod-3', name: 'Queso', status: 'ARCHIVED' },
    ]);

    const { getProductsWithoutExpiryTrackingData } = await import(
      '@/features/product-expiry/data/get-products-without-expiry-tracking.data'
    );

    const result = await getProductsWithoutExpiryTrackingData('store-xyz');

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'prod-2', name: 'Yogur', status: 'ACTIVE' });
    expect(result[1]).toEqual({ id: 'prod-3', name: 'Queso', status: 'ARCHIVED' });
  });
});

describe('getProductsWithoutExpiryTrackingData paging', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
    mockFindMany.mockResolvedValue([]);
  });

  it('pages in the query with skip / take and a stable order (name, then id)', async () => {
    const { getProductsWithoutExpiryTrackingData } = await import(
      '@/features/product-expiry/data/get-products-without-expiry-tracking.data'
    );

    await getProductsWithoutExpiryTrackingData('store-xyz', 'lec', { skip: 10, take: 10 });

    const args = mockFindMany.mock.calls[0] as unknown as [
      { where: Record<string, unknown>; skip: number; take: number; orderBy: unknown },
    ];
    expect(args[0].where).toMatchObject({ storeId: 'store-xyz', name: { contains: 'lec', mode: 'insensitive' } });
    expect(args[0].skip).toBe(10);
    expect(args[0].take).toBe(10);
    expect(args[0].orderBy).toEqual([{ name: 'asc' }, { id: 'asc' }]);
  });
});

describe('countProductsWithoutExpiryTrackingData', () => {
  it('counts with the same search as the list', async () => {
    mockCount.mockClear();
    const { countProductsWithoutExpiryTrackingData } = await import(
      '@/features/product-expiry/data/count-products-without-expiry-tracking.data'
    );

    await countProductsWithoutExpiryTrackingData('store-xyz', 'lec');

    const args = mockCount.mock.calls[0] as unknown as [{ where: Record<string, unknown> }];
    expect(args[0].where).toEqual({
      storeId: 'store-xyz',
      tracksExpiry: false,
      deletedAt: null,
      name: { contains: 'lec', mode: 'insensitive' },
    });
  });
});
