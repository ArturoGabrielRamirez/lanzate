/**
 * Integration-level tests for getStoreOrdersPaginatedData (Task Group 5.3)
 *
 * Mocks the Prisma client and asserts that the correct WHERE conditions
 * are applied (or omitted) based on the provided filter values.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';

import { getStoreOrdersPaginatedData } from '@/features/sales/data/get-store-orders-paginated.data';

// Hoist the mock so it is available before imports are resolved
vi.mock('@/lib/prisma', () => ({
  prisma: {
    order: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

// Import the mocked prisma after vi.mock so that the hoisted mock is in effect
import { prisma } from '@/lib/prisma';

const mockCount = prisma.order.count as ReturnType<typeof vi.fn>;
const mockFindMany = prisma.order.findMany as ReturnType<typeof vi.fn>;

describe('getStoreOrdersPaginatedData — filter WHERE conditions', () => {
  beforeEach(() => {
    mockCount.mockClear();
    mockFindMany.mockClear();
    mockCount.mockResolvedValue(0);
    mockFindMany.mockResolvedValue([]);
  });

  it('applies where.paymentStatus when filters.paymentStatus is set', async () => {
    await getStoreOrdersPaginatedData({ storeId: 'store-1', paymentStatus: 'PAID' });

    const whereArg = mockCount.mock.calls[0][0].where as Record<string, unknown>;
    expect(whereArg.paymentStatus).toBe('PAID');
  });

  it('applies where.createdAt.gte and .lte when valid dateFrom and dateTo are present', async () => {
    await getStoreOrdersPaginatedData({
      storeId: 'store-1',
      dateFrom: '2024-06-15',
      dateTo: '2024-12-31',
    });

    const whereArg = mockCount.mock.calls[0][0].where as Record<string, unknown>;
    const createdAt = whereArg.createdAt as Record<string, unknown>;

    expect(createdAt).toBeDefined();
    expect(createdAt.gte).toBeInstanceOf(Date);
    expect(createdAt.lte).toBeInstanceOf(Date);
    // Use UTC year to avoid timezone offset issues
    expect((createdAt.gte as Date).getUTCFullYear()).toBe(2024);
    expect((createdAt.lte as Date).getUTCFullYear()).toBe(2024);
  });

  it('does not set where.createdAt when dateFrom and dateTo are undefined', async () => {
    await getStoreOrdersPaginatedData({ storeId: 'store-1' });

    const whereArg = mockCount.mock.calls[0][0].where as Record<string, unknown>;
    expect(whereArg.createdAt).toBeUndefined();
  });

  it('does not set where.paymentStatus when filters.paymentStatus is undefined', async () => {
    await getStoreOrdersPaginatedData({ storeId: 'store-1' });

    const whereArg = mockCount.mock.calls[0][0].where as Record<string, unknown>;
    expect(whereArg.paymentStatus).toBeUndefined();
  });
});
