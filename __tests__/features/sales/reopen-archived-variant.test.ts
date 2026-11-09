/**
 * reopenCancelledOrderService — a line whose variant was archived since.
 *
 * Bajo "archivar una variante con stock lo deja inmóvil"
 * (agent-os/audits/sales-bajo-archived-variant-stock.md): archiving took the
 * variant's stock to 0, so reopening used to fail with a misleading "sin
 * stock". Now it says the variant no longer exists (REOPEN_VARIANT_ARCHIVED,
 * with the line's name), before touching any reservation. The variants are
 * held FOR KEY SHARE first, so an archive at the same instant waits.
 *
 * No database: `@/lib/prisma` and the data functions it calls are mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

interface Call {
  name: string;
  args: unknown;
}

const calls: Call[] = [];
let releasedReservations: Array<{ id: string; variantId: string; branchId: string; quantity: number }> = [];
let archivedLine: { productNameSnapshot: string; variantNameSnapshot: string | null } | null = null;

const tx = {
  $executeRaw: async (...args: unknown[]) => {
    calls.push({ name: '$executeRaw', args });
    return 1;
  },
  $queryRaw: async (...args: unknown[]) => {
    calls.push({ name: '$queryRaw', args });
    return [];
  },
  order: {
    findFirst: async () => ({ channel: 'POS', lifecycleStatus: 'CANCELLED', paymentStatus: 'UNPAID', selectedPaymentMethod: null }),
  },
  orderItem: {
    findMany: async () => [{ variantId: 'variant-b' }, { variantId: 'variant-a' }, { variantId: 'variant-a' }],
    findFirst: async (args: unknown) => {
      calls.push({ name: 'orderItem.findFirst', args });
      return archivedLine;
    },
  },
  inventoryReservation: {
    findMany: async () => {
      calls.push({ name: 'inventoryReservation.findMany', args: null });
      return releasedReservations;
    },
  },
};

mock.module('@/lib/prisma', () => ({
  prisma: { $transaction: (callback: (t: unknown) => unknown) => callback(tx) },
}));
mock.module('@/features/stores/data/get-checkout-settings.data', () => ({ getCheckoutSettingsData: async () => ({}) }));
mock.module('@/features/sales/data/lock-order-for-update.data', () => ({ lockOrderForUpdateData: async () => {} }));
mock.module('@/features/sales/data/get-order-reopen-blocker.data', () => ({ getOrderReopenBlockerData: async () => null }));

const { reopenCancelledOrderService } = await import('@/features/sales/services/reopen-cancelled-order.service');
const { ORDER_ERROR_MESSAGES } = await import('@/features/sales/constants/messages');
const { PosOrderError } = await import('@/features/sales/utils/pos-order-error');

async function rejectionOf(promise: Promise<unknown>): Promise<Error | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error as Error;
  }
}

beforeEach(() => {
  calls.length = 0;
  releasedReservations = [];
  archivedLine = null;
});

describe('reopenCancelledOrderService — archived variant', () => {
  it('a line of an archived variant: clear error with its name, reservations untouched', async () => {
    archivedLine = { productNameSnapshot: 'Remera', variantNameSnapshot: 'Rojo / M' };

    const error = await rejectionOf(reopenCancelledOrderService('order-1', 'store-1', 'user-1'));

    expect(error).toBeInstanceOf(PosOrderError);
    expect(error?.message).toBe(ORDER_ERROR_MESSAGES.REOPEN_VARIANT_ARCHIVED);
    expect((error as InstanceType<typeof PosOrderError>).messageValues).toEqual({ product: 'Remera (Rojo / M)' });
    // Read (for their branches, sales-bajo-stock-lock-order.md) but never held again
    expect(calls.map((c) => c.name)).not.toContain('inventoryReservation.updateMany');
  });

  it("locks the reservations' branches (FOR KEY SHARE, by id) before the variants", async () => {
    releasedReservations = [
      { id: 'r-1', variantId: 'variant-a', branchId: 'branch-2', quantity: 1 },
      { id: 'r-2', variantId: 'variant-b', branchId: 'branch-1', quantity: 1 },
      { id: 'r-3', variantId: 'variant-b', branchId: 'branch-2', quantity: 1 },
    ];
    archivedLine = { productNameSnapshot: 'Taza', variantNameSnapshot: null };

    await rejectionOf(reopenCancelledOrderService('order-1', 'store-1', 'user-1'));

    const branchLockIndex = calls.findIndex((c) => c.name === '$queryRaw');
    const variantLockIndex = calls.findIndex((c) => c.name === '$executeRaw');
    expect(branchLockIndex).toBeGreaterThanOrEqual(0);
    expect(branchLockIndex).toBeLessThan(variantLockIndex);
    const [sql] = calls[branchLockIndex].args as [{ sql: string; values: unknown[] }];
    expect(sql.sql).toContain('FROM branches');
    expect(sql.sql).toContain('ORDER BY id FOR KEY SHARE');
    expect(sql.values).toEqual(['branch-1', 'branch-2']);
  });

  it('holds the order variants FOR KEY SHARE, sorted and deduplicated, before checking', async () => {
    archivedLine = { productNameSnapshot: 'Taza', variantNameSnapshot: null };

    const error = await rejectionOf(reopenCancelledOrderService('order-1', 'store-1', 'user-1'));
    expect((error as InstanceType<typeof PosOrderError>).messageValues).toEqual({ product: 'Taza' });

    const lockIndex = calls.findIndex((c) => c.name === '$executeRaw');
    const checkIndex = calls.findIndex((c) => c.name === 'orderItem.findFirst');
    expect(lockIndex).toBeGreaterThanOrEqual(0);
    expect(lockIndex).toBeLessThan(checkIndex);
    const [sql] = calls[lockIndex].args as [{ sql: string; values: unknown[] }];
    expect(sql.sql).toContain('FROM product_variants');
    expect(sql.sql).toContain('FOR KEY SHARE');
    expect(sql.values).toEqual(['variant-a', 'variant-b']);
    expect(calls[checkIndex].args).toMatchObject({ where: { orderId: 'order-1', variant: { deletedAt: { not: null } } } });
  });

  it('no archived line: goes on to the reservations as before', async () => {
    // The fake has no updateMany for reservations: it stops a bit later, past the new check
    await rejectionOf(reopenCancelledOrderService('order-1', 'store-1', 'user-1'));

    expect(calls.map((c) => c.name)).toContain('inventoryReservation.findMany');
  });
});
