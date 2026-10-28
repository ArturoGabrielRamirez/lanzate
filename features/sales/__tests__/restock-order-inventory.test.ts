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
 */
import { beforeEach, describe, expect, it } from 'vitest';

import type { PrismaTransactionClient } from '@/features/global/types';
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data';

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

function createFakeTx(tracksExpiryByVariant = new Map<string, boolean>()) {
  const movements: FakeMovement[] = [];
  const inventory = new Map<string, number>();
  const batches = new Map<string, { quantity: number; expiryDate: Date }>();
  const consumptions: FakeConsumption[] = [];
  const orderItems: Array<{ id: string; variantId: string; quantity: number }> = [];

  const tx = {
    $executeRaw: async () => 1,
    inventoryMovement: {
      findMany: async ({ where }: { where: { orderId: string; type: { in: string[] } } }) =>
        movements.filter((m) => m.orderId === where.orderId && where.type.in.includes(m.type)),
      create: async ({ data }: { data: FakeMovement }) => {
        movements.push(data);
        return data;
      },
    },
    orderItem: {
      findMany: async () => orderItems,
    },
    productVariant: {
      findMany: async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.map((id) => ({
          id,
          trackInventory: true,
          product: { trackInventory: true, tracksExpiry: tracksExpiryByVariant.get(id) ?? false },
        })),
    },
    variantInventory: {
      upsert: async ({ where, create, update }: {
        where: { variantId_branchId: { variantId: string; branchId: string } };
        create: { quantity: number };
        update: { quantity: { increment: number } };
      }) => {
        const key = `${where.variantId_branchId.variantId}_${where.variantId_branchId.branchId}`;
        inventory.set(key, inventory.has(key) ? (inventory.get(key) ?? 0) + update.quantity.increment : create.quantity);
      },
    },
    batchConsumption: {
      findMany: async ({ where }: { where: { orderItemId: string } }) =>
        consumptions
          .filter((c) => c.orderItemId === where.orderItemId)
          .map((c) => ({ ...c, batch: { quantity: batches.get(c.batchId)!.quantity, expiryDate: batches.get(c.batchId)!.expiryDate } })),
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

  /** A sale of `quantity` units of the item, deducted at `branchId` (one SALE_DEDUCT per item). */
  const sell = (orderItemId: string, variantId: string, quantity: number, branchId = 'branch-1') => {
    movements.push({ variantId, branchId, type: 'SALE_DEDUCT', quantityDelta: -quantity, orderId: 'order-1', orderItemId });
  };

  return { tx: tx as unknown as PrismaTransactionClient, movements, inventory, batches, consumptions, orderItems, sell };
}

const baseItem = { orderItemId: 'item-1', variantId: 'variant-1', branchId: 'branch-1', quantity: 10 };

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

  it('restocks at the branch the units were deducted at, not the fulfillment branch', async () => {
    const fake = createFakeTx();
    fake.sell('item-1', 'variant-1', 2, 'branch-sale');

    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      items: [{ ...baseItem, branchId: 'branch-pickup', quantity: 2 }],
      createdByUserId: 'user-1',
    });

    expect(fake.inventory.get('variant-1_branch-sale')).toBe(2);
    expect(fake.inventory.has('variant-1_branch-pickup')).toBe(false);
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
    fake.batches.set('lot-nov', { quantity: 0, expiryDate: new Date('2026-11-05') });
    fake.batches.set('lot-dec', { quantity: 5, expiryDate: new Date('2026-12-05') });
    fake.consumptions.push(
      { batchId: 'lot-nov', orderItemId: 'item-1', variantId: 'variant-expiry', branchId: 'branch-1', quantityDelta: 2 },
      { batchId: 'lot-dec', orderItemId: 'item-1', variantId: 'variant-expiry', branchId: 'branch-1', quantityDelta: 1 },
    );
    fake.sell('item-1', 'variant-expiry', 3);

    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      items: [{ orderItemId: 'item-1', variantId: 'variant-expiry', branchId: 'branch-1', quantity: 3 }],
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
