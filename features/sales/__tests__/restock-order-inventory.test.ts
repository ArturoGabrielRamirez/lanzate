/**
 * Regression tests for restockOrderInventoryData — docs/inventory-cancel-refund.md,
 * hallazgos 1, 2 y 4, and point 11 of the POS money-integrity guide:
 * - repeated partial refunds / refund-then-cancel never restock the same units twice;
 * - only what an item actually deducted (its SALE_DEDUCT) is restocked — cancelling
 *   an order that never deducted stock restocks nothing;
 * - units go back to the branch they were deducted at;
 * - products that track expiry get their units back into the same lots.
 *
 * Uses a minimal in-memory fake of the Prisma transaction client instead of mocking
 * @/lib/prisma, since restockOrderInventoryData receives `tx` directly as input.
 * Variants archived since the sale are covered in
 * __tests__/features/sales/restock-archived-variant.test.ts.
 */
import { beforeEach, describe, expect, it } from 'bun:test';

import type { PrismaTransactionClient } from '@/features/global/types';
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data';

import type { Prisma } from '@prisma/client';

interface FakeMovement {
  variantId: string;
  branchId: string;
  type: 'SALE_DEDUCT' | 'CANCEL_RESTOCK' | 'RETURN_RESTOCK';
  quantityDelta: number;
  orderId: string;
  orderItemId: string | null;
  orderRefundId?: string | null;
}

interface FakeConsumption {
  batchId: string;
  orderItemId: string;
  variantId: string;
  branchId: string;
  quantityDelta: number;
}

interface FakeBatch {
  branchId: string;
  quantity: number;
  expiryDate: Date;
  receivedAt: Date;
  createdAt: Date;
}

/**
 * The fake follows what restockOrderInventoryData does today: the order lock
 * and the variants' FOR KEY SHARE go through $executeRaw, the branch lock
 * (lockBranchesForStockData) and the stock-row lock (lockVariantInventoriesData)
 * through $queryRaw, missing stock rows are created with
 * variantInventory.createMany, and the stock moves with one raw UPDATE
 * (applyVariantInventoryDeltasData) — the fake reads its (variant, branch,
 * delta) triplets out of the SQL values to keep `inventory` up to date.
 */
function createFakeTx(tracksExpiryByVariant = new Map<string, boolean>()) {
  const movements: FakeMovement[] = [];
  const inventory = new Map<string, number>();
  const batches = new Map<string, FakeBatch>();
  const consumptions: FakeConsumption[] = [];
  const orderItems: Array<{ id: string; variantId: string; quantity: number }> = [];
  /** Branch ids each $queryRaw on `branches` locked, in call order. */
  const lockedBranchIds: string[][] = [];

  const tx = {
    $executeRaw: async (query: Prisma.Sql) => {
      if (query.sql.includes('UPDATE variant_inventory')) {
        const values = query.values;
        for (let i = 0; i < values.length; i += 3) {
          const key = `${values[i]}_${values[i + 1]}`;
          inventory.set(key, (inventory.get(key) ?? 0) + Number(values[i + 2]));
        }
      }
      return 1;
    },
    $queryRaw: async (query: Prisma.Sql) => {
      if (query.sql.includes('FROM branches')) lockedBranchIds.push(query.values as string[]);
      return [];
    },
    inventoryMovement: {
      findMany: async ({ where }: { where: { orderId: string; type: { in: string[] } } }) =>
        movements.filter((m) => m.orderId === where.orderId && where.type.in.includes(m.type)),
      createMany: async ({ data }: { data: FakeMovement[] }) => {
        movements.push(...data);
        return { count: data.length };
      },
    },
    orderItem: {
      findMany: async () => orderItems,
    },
    productVariant: {
      findMany: async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.map((id) => ({
          id,
          deletedAt: null,
          trackInventory: true,
          product: { trackInventory: true, tracksExpiry: tracksExpiryByVariant.get(id) ?? false },
        })),
    },
    // No branch archived since the sale here (M12's return branch is out of scope of this file)
    branch: {
      findMany: async () => [],
    },
    variantInventory: {
      createMany: async ({ data }: { data: Array<{ variantId: string; branchId: string; quantity: number }> }) => {
        let count = 0;
        for (const row of data) {
          const key = `${row.variantId}_${row.branchId}`;
          if (inventory.has(key)) continue;
          inventory.set(key, row.quantity);
          count++;
        }
        return { count };
      },
    },
    batchConsumption: {
      findMany: async ({ where }: { where: { orderItemId: string; batch?: { branchId: string } } }) =>
        consumptions
          .filter((c) => c.orderItemId === where.orderItemId)
          .filter((c) => !where.batch || batches.get(c.batchId)!.branchId === where.batch.branchId)
          .map((c) => {
            const batch = batches.get(c.batchId)!;
            return {
              ...c,
              batch: { quantity: batch.quantity, expiryDate: batch.expiryDate, receivedAt: batch.receivedAt, createdAt: batch.createdAt },
            };
          }),
      create: async ({ data }: { data: FakeConsumption }) => {
        consumptions.push(data);
        return data;
      },
    },
    productBatch: {
      update: async ({ where, data }: { where: { id: string }; data: { quantity: number } }) => {
        batches.get(where.id)!.quantity = data.quantity;
        return { id: where.id, ...batches.get(where.id) };
      },
    },
  };

  /** A lot of `quantity` units at `branchId`, received on the given date. */
  const addBatch = (id: string, quantity: number, expiryDate: Date, branchId = 'branch-1') => {
    batches.set(id, { branchId, quantity, expiryDate, receivedAt: new Date('2026-10-01'), createdAt: new Date('2026-10-01') });
  };

  /** A sale of `quantity` units of the item, deducted at `branchId` (one SALE_DEDUCT per item). */
  const sell = (orderItemId: string, variantId: string, quantity: number, branchId = 'branch-1') => {
    movements.push({ variantId, branchId, type: 'SALE_DEDUCT', quantityDelta: -quantity, orderId: 'order-1', orderItemId });
  };

  return { tx: tx as unknown as PrismaTransactionClient, movements, inventory, batches, consumptions, orderItems, lockedBranchIds, addBatch, sell };
}

const baseItem = { orderItemId: 'item-1', variantId: 'variant-1', quantity: 10 };

describe('restockOrderInventoryData — cumulative per-item restock cap', () => {
  let fake: ReturnType<typeof createFakeTx>;

  beforeEach(() => {
    fake = createFakeTx();
    fake.sell('item-1', 'variant-1', 10);
  });

  it('caps repeated partial refunds at the sold quantity (hallazgo 1)', async () => {
    for (const orderRefundId of ['refund-1', 'refund-2', 'refund-3']) {
      await restockOrderInventoryData({ tx: fake.tx, orderId: 'order-1', orderRefundId, items: [baseItem], createdByUserId: 'user-1' });
    }

    expect(fake.inventory.get('variant-1_branch-1')).toBe(10);
    const restocks = fake.movements.filter((m) => m.type !== 'SALE_DEDUCT');
    expect(restocks).toHaveLength(1);
    expect(restocks[0]).toMatchObject({ quantityDelta: 10, orderItemId: 'item-1' });
  });

  it('does not double-restock when a refund is followed by a cancellation of the same order (hallazgo 2)', async () => {
    await restockOrderInventoryData({ tx: fake.tx, orderId: 'order-1', orderRefundId: 'refund-1', items: [baseItem], createdByUserId: 'user-1' });
    await restockOrderInventoryData({ tx: fake.tx, orderId: 'order-1', items: [baseItem], createdByUserId: 'user-1' });

    expect(fake.inventory.get('variant-1_branch-1')).toBe(10);
    const restocks = fake.movements.filter((m) => m.type !== 'SALE_DEDUCT');
    expect(restocks.map((m) => m.type)).toEqual(['RETURN_RESTOCK']);
  });

  it('restocks the remaining quantity only when a partial restock already happened', async () => {
    fake.movements.push({
      variantId: 'variant-1',
      branchId: 'branch-1',
      type: 'RETURN_RESTOCK',
      quantityDelta: 4,
      orderId: 'order-1',
      orderItemId: 'item-1',
      orderRefundId: 'refund-0',
    });

    await restockOrderInventoryData({ tx: fake.tx, orderId: 'order-1', items: [baseItem], createdByUserId: 'user-1' });

    expect(fake.inventory.get('variant-1_branch-1')).toBe(6);
    expect(fake.movements.find((m) => m.type === 'CANCEL_RESTOCK')?.quantityDelta).toBe(6);
  });
});

describe('restockOrderInventoryData — only what was deducted (point 11)', () => {
  it('restocks nothing for an order that never deducted stock (pay later, quote, seña)', async () => {
    const fake = createFakeTx();

    await restockOrderInventoryData({ tx: fake.tx, orderId: 'order-1', items: [baseItem], createdByUserId: 'user-1' });

    expect(fake.inventory.size).toBe(0);
    expect(fake.movements).toHaveLength(0);
  });

  it('restocks at the branch the units were deducted at', async () => {
    const fake = createFakeTx();
    fake.sell('item-1', 'variant-1', 2, 'branch-sale');

    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      items: [{ ...baseItem, quantity: 2 }],
      createdByUserId: 'user-1',
    });

    expect(fake.inventory.get('variant-1_branch-sale')).toBe(2);
    // The branch it goes back to is locked before the stock rows (sales-bajo-stock-lock-order.md)
    expect(fake.lockedBranchIds).toEqual([['branch-sale']]);
  });

  it('old orders (SALE_DEDUCT without orderItemId) still restock what their variant deducted', async () => {
    const fake = createFakeTx();
    fake.movements.push({ variantId: 'variant-1', branchId: 'branch-1', type: 'SALE_DEDUCT', quantityDelta: -3, orderId: 'order-1', orderItemId: null });
    fake.orderItems.push({ id: 'item-1', variantId: 'variant-1', quantity: 3 });

    await restockOrderInventoryData({ tx: fake.tx, orderId: 'order-1', items: [{ ...baseItem, quantity: 3 }], createdByUserId: 'user-1' });

    expect(fake.inventory.get('variant-1_branch-1')).toBe(3);
  });
});

describe('restockOrderInventoryData — lots (hallazgo 4, resolved in point 11)', () => {
  it('puts the units back into the same lots they were consumed from', async () => {
    const fake = createFakeTx(new Map([['variant-expiry', true]]));
    fake.addBatch('lot-nov', 0, new Date('2026-11-05'));
    fake.addBatch('lot-dec', 5, new Date('2026-12-05'));
    fake.consumptions.push(
      { batchId: 'lot-nov', orderItemId: 'item-1', variantId: 'variant-expiry', branchId: 'branch-1', quantityDelta: 2 },
      { batchId: 'lot-dec', orderItemId: 'item-1', variantId: 'variant-expiry', branchId: 'branch-1', quantityDelta: 1 },
    );
    fake.sell('item-1', 'variant-expiry', 3);

    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      items: [{ orderItemId: 'item-1', variantId: 'variant-expiry', quantity: 3 }],
      createdByUserId: 'user-1',
    });

    expect(fake.inventory.get('variant-expiry_branch-1')).toBe(3);
    expect(fake.batches.get('lot-nov')?.quantity).toBe(2);
    expect(fake.batches.get('lot-dec')?.quantity).toBe(6);
    expect(fake.consumptions.filter((c) => c.quantityDelta < 0).map((c) => [c.batchId, c.quantityDelta])).toEqual([
      ['lot-nov', -2],
      ['lot-dec', -1],
    ]);
  });
});
