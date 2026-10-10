/**
 * Regression tests for restockOrderInventoryData — docs/inventory-cancel-refund.md,
 * hallazgos 1 y 2 (repeated partial refunds / refund-then-cancel double restocking
 * the same sold quantity).
 *
 * Uses a minimal in-memory fake of the Prisma transaction client instead of mocking
 * @/lib/prisma, since restockOrderInventoryData receives `tx` directly as input.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaTransactionClient } from '@/features/global/types';
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data';


interface FakeMovement {
  variantId: string;
  branchId: string;
  type: 'CANCEL_RESTOCK' | 'RETURN_RESTOCK';
  quantityDelta: number;
  orderId: string;
  orderItemId: string | null;
  orderRefundId: string | null | undefined;
}

interface GroupByArgs {
  where: { orderItemId: { in: string[] }; type: { in: string[] } };
}

interface CreateArgs {
  data: FakeMovement;
}

interface FindManyArgs {
  where: { id: { in: string[] } };
}

interface UpsertArgs {
  where: { variantId_branchId: { variantId: string; branchId: string } };
  create: { quantity: number };
  update: { quantity: { increment: number } };
}

function createFakeTx(tracksExpiryByVariant = new Map<string, boolean>()) {
  const movements: FakeMovement[] = [];
  const inventory = new Map<string, number>();

  const tx = {
    $executeRaw: async () => 1,
    inventoryMovement: {
      groupBy: async ({ where }: GroupByArgs) => {
        const { in: orderItemIds } = where.orderItemId;
        const { in: types } = where.type;
        const sums = new Map<string, number>();
        for (const m of movements) {
          if (!m.orderItemId) continue;
          if (!orderItemIds.includes(m.orderItemId)) continue;
          if (!types.includes(m.type)) continue;
          sums.set(m.orderItemId, (sums.get(m.orderItemId) ?? 0) + m.quantityDelta);
        }
        return Array.from(sums.entries()).map(([orderItemId, sum]) => ({
          orderItemId,
          _sum: { quantityDelta: sum },
        }));
      },
      create: async ({ data }: CreateArgs) => {
        movements.push(data);
        return data;
      },
    },
    productVariant: {
      findMany: async ({ where }: FindManyArgs) =>
        where.id.in.map((id) => ({
          id,
          product: { trackInventory: true, tracksExpiry: tracksExpiryByVariant.get(id) ?? false },
        })),
    },
    variantInventory: {
      upsert: async ({ where, create, update }: UpsertArgs) => {
        const key = `${where.variantId_branchId.variantId}_${where.variantId_branchId.branchId}`;
        if (!inventory.has(key)) {
          inventory.set(key, create.quantity);
        } else {
          inventory.set(key, (inventory.get(key) ?? 0) + update.quantity.increment);
        }
      },
    },
  };

  return { tx: tx as unknown as PrismaTransactionClient, movements, inventory };
}

describe('restockOrderInventoryData — cumulative per-item restock cap', () => {
  let fake: ReturnType<typeof createFakeTx>;

  beforeEach(() => {
    fake = createFakeTx();
  });

  it('caps repeated partial refunds at the sold quantity (hallazgo 1)', async () => {
    const baseItem = {
      orderItemId: 'item-1',
      variantId: 'variant-1',
      branchId: 'branch-1',
      quantity: 10,
    };

    // Three separate $1 partial refunds, each with itemsReturned=true (todo-o-nada),
    // each creating its own OrderRefund id — exactly the repro from hallazgo 1.
    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      orderRefundId: 'refund-1',
      items: [baseItem],
      createdByUserId: 'user-1',
    });
    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      orderRefundId: 'refund-2',
      items: [baseItem],
      createdByUserId: 'user-1',
    });
    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      orderRefundId: 'refund-3',
      items: [baseItem],
      createdByUserId: 'user-1',
    });

    expect(fake.inventory.get('variant-1_branch-1')).toBe(10);
    expect(fake.movements).toHaveLength(1);
    expect(fake.movements[0].quantityDelta).toBe(10);
    expect(fake.movements[0].orderItemId).toBe('item-1');
  });

  it('does not double-restock when a refund is followed by a cancellation of the same order (hallazgo 2)', async () => {
    const baseItem = {
      orderItemId: 'item-1',
      variantId: 'variant-1',
      branchId: 'branch-1',
      quantity: 10,
    };

    // Refund with restock (RETURN_RESTOCK)
    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      orderRefundId: 'refund-1',
      items: [baseItem],
      createdByUserId: 'user-1',
    });

    // Later, cancelling the same order with RESTOCK_ALL (CANCEL_RESTOCK, no orderRefundId)
    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      items: [baseItem],
      createdByUserId: 'user-1',
    });

    expect(fake.inventory.get('variant-1_branch-1')).toBe(10);
    expect(fake.movements).toHaveLength(1);
    expect(fake.movements[0].type).toBe('RETURN_RESTOCK');
  });

  it('restocks the remaining quantity only when a partial restock already happened', async () => {
    const baseItem = {
      orderItemId: 'item-1',
      variantId: 'variant-1',
      branchId: 'branch-1',
      quantity: 10,
    };

    // Simulate a prior partial restock of 4 units via RESTOCK_ITEMS-equivalent history.
    fake.movements.push({
      variantId: 'variant-1',
      branchId: 'branch-1',
      type: 'RETURN_RESTOCK',
      quantityDelta: 4,
      orderId: 'order-1',
      orderItemId: 'item-1',
      orderRefundId: 'refund-0',
    });

    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      items: [baseItem],
      createdByUserId: 'user-1',
    });

    // Only the remaining 6 units should be restocked by this call's own upsert.
    expect(fake.inventory.get('variant-1_branch-1')).toBe(6);
    const newMovement = fake.movements.find((m) => m.type === 'CANCEL_RESTOCK');
    expect(newMovement?.quantityDelta).toBe(6);
  });
});

describe('restockOrderInventoryData — ProductBatch visibility warning (hallazgo 4)', () => {
  it('warns when restocking a variant whose product tracks expiry, without touching ProductBatch', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const tracksExpiryByVariant = new Map([['variant-expiry', true]]);
    const fake = createFakeTx(tracksExpiryByVariant);

    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      items: [
        {
          orderItemId: 'item-1',
          variantId: 'variant-expiry',
          branchId: 'branch-1',
          quantity: 5,
        },
      ],
      createdByUserId: 'user-1',
    });

    // VariantInventory still goes up correctly — this is a visibility warning,
    // not a block.
    expect(fake.inventory.get('variant-expiry_branch-1')).toBe(5);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('ProductBatch'),
      'variant-expiry',
      expect.anything(),
      'branch-1',
      expect.anything(),
      5,
    );

    warnSpy.mockRestore();
  });

  it('does not warn when the product does not track expiry', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const fake = createFakeTx(new Map([['variant-1', false]]));

    await restockOrderInventoryData({
      tx: fake.tx,
      orderId: 'order-1',
      items: [
        {
          orderItemId: 'item-1',
          variantId: 'variant-1',
          branchId: 'branch-1',
          quantity: 5,
        },
      ],
      createdByUserId: 'user-1',
    });

    expect(warnSpy).not.toHaveBeenCalled();

    warnSpy.mockRestore();
  });
});
