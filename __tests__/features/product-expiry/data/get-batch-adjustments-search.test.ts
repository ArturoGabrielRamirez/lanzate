/**
 * getBatchAdjustmentsByStoreData — search
 *
 * The reports page's search box matches a report by its product name or its batch code, ignoring
 * case and surrounding spaces, inside the store (and branch) scope; an empty or blank search adds
 * no condition. The same `where` is used for the page and for the total. The sort order of the
 * page (`sort`) maps to its orderBy, newest first by default. Prisma is mocked.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

const mockFindMany = mock(async (_args: unknown) => [] as unknown[]);
const mockCount = mock(async (_args: unknown) => 0);

mock.module('@/lib/prisma', () => ({
  prisma: {
    batchAdjustment: {
      findMany: mockFindMany,
      count: mockCount,
    },
  },
}));

const { getBatchAdjustmentsByStoreData } = await import(
  '@/features/product-expiry/data/get-batch-adjustments-by-store.data'
);

type WhereArgs = { where: { batch: Record<string, unknown> } };

function lastWhere() {
  return (mockFindMany.mock.calls.at(-1)?.[0] as WhereArgs).where;
}

describe('getBatchAdjustmentsByStoreData search', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
    mockCount.mockClear();
  });

  it('matches the product name or the batch code, case-insensitive and trimmed, within the store and branch', async () => {
    await getBatchAdjustmentsByStoreData({ storeId: 'store-1', filters: { search: '  Leche ', branchId: 'branch-1' } });

    expect(lastWhere().batch).toEqual({
      storeId: 'store-1',
      branchId: 'branch-1',
      OR: [
        { product: { name: { contains: 'Leche', mode: 'insensitive' } } },
        { batchCode: { contains: 'Leche', mode: 'insensitive' } },
      ],
    });
    // The total counts the same reports the page shows
    expect((mockCount.mock.calls.at(-1)?.[0] as WhereArgs).where).toEqual(lastWhere());
  });

  it('adds no condition for an empty or blank search', async () => {
    await getBatchAdjustmentsByStoreData({ storeId: 'store-1', filters: { search: '   ' } });
    expect(lastWhere().batch).toEqual({ storeId: 'store-1' });

    await getBatchAdjustmentsByStoreData({ storeId: 'store-1', filters: {} });
    expect(lastWhere().batch).toEqual({ storeId: 'store-1' });
  });

  it('orders newest first by default and by the chosen sort', async () => {
    const lastOrderBy = () => (mockFindMany.mock.calls.at(-1)?.[0] as { orderBy: unknown }).orderBy;

    await getBatchAdjustmentsByStoreData({ storeId: 'store-1' });
    expect(lastOrderBy()).toEqual([{ createdAt: 'desc' }]);

    await getBatchAdjustmentsByStoreData({ storeId: 'store-1', filters: { sort: 'createdAt-asc' } });
    expect(lastOrderBy()).toEqual([{ createdAt: 'asc' }]);

    // Reports without a loss amount go last; ties fall back to the newest
    await getBatchAdjustmentsByStoreData({ storeId: 'store-1', filters: { sort: 'costAmount-desc' } });
    expect(lastOrderBy()).toEqual([{ costAmount: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }]);
  });
});
