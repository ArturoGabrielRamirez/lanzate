/**
 * restockOrderInventoryData — a variant archived since the sale (no database).
 *
 * Bajo "archivar una variante con stock lo deja inmóvil"
 * (agent-os/audits/sales-bajo-archived-variant-stock.md): archiving takes the
 * variant's stock to 0, so cancelling or refunding one of its old sales must
 * not put units back into it (nor into its lots). The order gets a stock note
 * instead (NOTE_ADDED, ARCHIVED_VARIANT_NOT_RESTOCKED). Same rule for the
 * cancellation (CANCEL_RESTOCK), the panel refund and Mercado Pago's
 * (RETURN_RESTOCK) — they all go through this function.
 *
 * The function receives `tx`, so each test hands it a hand-built fake that
 * records every call (same approach as archive-or-delete-variant.test.ts).
 */

import { describe, expect, it } from 'bun:test';

import type { PrismaTransactionClient } from '@/features/global/types';
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data';

interface FakeMovement {
  type: 'SALE_DEDUCT' | 'CANCEL_RESTOCK' | 'RETURN_RESTOCK';
  orderItemId: string | null;
  variantId: string;
  branchId: string;
  quantityDelta: number;
}

interface FakeVariant {
  id: string;
  deletedAt: Date | null;
  tracksExpiry?: boolean;
}

interface Call {
  name: string;
  args: unknown;
}

const ORDER_ID = 'order-1';

function buildFakeTx(variants: FakeVariant[], movements: FakeMovement[]) {
  const calls: Call[] = [];
  const record = (name: string, args: unknown) => calls.push({ name, args });

  const tx = {
    $executeRaw: async (...args: unknown[]) => {
      record('$executeRaw', args);
      return 1;
    },
    $queryRaw: async (...args: unknown[]) => {
      record('$queryRaw', args);
      return [];
    },
    inventoryMovement: {
      findMany: async () => movements,
      createMany: async (args: unknown) => {
        record('inventoryMovement.createMany', args);
        return { count: 1 };
      },
    },
    orderItem: {
      findMany: async (args: { where: { id?: { in: string[] } } }) => {
        record('orderItem.findMany', args);
        return (args.where.id?.in ?? []).map((id) => ({
          id,
          productNameSnapshot: `Remera ${id}`,
          variantNameSnapshot: id === 'item-archived' ? 'Rojo / M' : null,
        }));
      },
    },
    productVariant: {
      findMany: async () =>
        variants.map((v) => ({
          id: v.id,
          deletedAt: v.deletedAt,
          trackInventory: true,
          product: { trackInventory: true, tracksExpiry: v.tracksExpiry ?? false },
        })),
    },
    branch: {
      findMany: async () => [],
    },
    variantInventory: {
      createMany: async (args: unknown) => {
        record('variantInventory.createMany', args);
        return { count: 0 };
      },
    },
    batchConsumption: {
      findMany: async (args: unknown) => {
        record('batchConsumption.findMany', args);
        return [];
      },
    },
    orderEvent: {
      create: async (args: unknown) => {
        record('orderEvent.create', args);
        return { id: 'event-1' };
      },
    },
  };

  return { tx: tx as unknown as PrismaTransactionClient, calls };
}

function sale(orderItemId: string, variantId: string, quantity: number): FakeMovement {
  return { type: 'SALE_DEDUCT', orderItemId, variantId, branchId: 'branch-1', quantityDelta: -quantity };
}

function stockWarningsOf(calls: Call[]) {
  return calls
    .filter((c) => c.name === 'orderEvent.create')
    .map((c) => (c.args as { data: { type: string; metadata: { stockWarnings: unknown[] } } }).data);
}

function restockedRows(calls: Call[]) {
  const call = calls.find((c) => c.name === 'inventoryMovement.createMany');
  return call ? (call.args as { data: Array<{ variantId: string; type: string; quantityDelta: number }> }).data : [];
}

describe('restockOrderInventoryData — archived variant', () => {
  it('a refund of an archived variant puts nothing back and notes it on the order', async () => {
    const { tx, calls } = buildFakeTx(
      [{ id: 'variant-archived', deletedAt: new Date() }],
      [sale('item-archived', 'variant-archived', 3)],
    );

    await restockOrderInventoryData({
      tx,
      orderId: ORDER_ID,
      orderRefundId: 'refund-1',
      items: [{ orderItemId: 'item-archived', variantId: 'variant-archived', quantity: 3 }],
      createdByUserId: 'user-1',
    });

    expect(calls.map((c) => c.name)).not.toContain('variantInventory.createMany');
    expect(restockedRows(calls)).toEqual([]);

    const events = stockWarningsOf(calls);
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('NOTE_ADDED');
    expect(events[0].metadata.stockWarnings).toEqual([
      { code: 'ARCHIVED_VARIANT_NOT_RESTOCKED', productName: 'Remera item-archived (Rojo / M)', quantity: 3 },
    ]);
  });

  it('a cancellation follows the same rule', async () => {
    const { tx, calls } = buildFakeTx(
      [{ id: 'variant-archived', deletedAt: new Date() }],
      [sale('item-archived', 'variant-archived', 2)],
    );

    await restockOrderInventoryData({
      tx,
      orderId: ORDER_ID,
      items: [{ orderItemId: 'item-archived', variantId: 'variant-archived', quantity: 2 }],
      createdByUserId: 'user-1',
    });

    expect(restockedRows(calls)).toEqual([]);
    expect(stockWarningsOf(calls)[0].metadata.stockWarnings).toEqual([
      { code: 'ARCHIVED_VARIANT_NOT_RESTOCKED', productName: 'Remera item-archived (Rojo / M)', quantity: 2 },
    ]);
  });

  it('an order with an archived line and a live one: the live one goes back, the archived one is noted', async () => {
    const { tx, calls } = buildFakeTx(
      [
        { id: 'variant-archived', deletedAt: new Date() },
        { id: 'variant-live', deletedAt: null },
      ],
      [sale('item-archived', 'variant-archived', 1), sale('item-live', 'variant-live', 4)],
    );

    await restockOrderInventoryData({
      tx,
      orderId: ORDER_ID,
      orderRefundId: 'refund-1',
      items: [
        { orderItemId: 'item-archived', variantId: 'variant-archived', quantity: 1 },
        { orderItemId: 'item-live', variantId: 'variant-live', quantity: 4 },
      ],
      createdByUserId: 'user-1',
    });

    const restocked = restockedRows(calls);
    expect(restocked).toHaveLength(1);
    expect(restocked[0]).toMatchObject({ variantId: 'variant-live', type: 'RETURN_RESTOCK', quantityDelta: 4 });
    expect(stockWarningsOf(calls)[0].metadata.stockWarnings).toEqual([
      { code: 'ARCHIVED_VARIANT_NOT_RESTOCKED', productName: 'Remera item-archived (Rojo / M)', quantity: 1 },
    ]);
  });

  it('an archived variant of an expiry product: nothing goes back to its lots either', async () => {
    const { tx, calls } = buildFakeTx(
      [{ id: 'variant-archived', deletedAt: new Date(), tracksExpiry: true }],
      [sale('item-archived', 'variant-archived', 2)],
    );

    await restockOrderInventoryData({
      tx,
      orderId: ORDER_ID,
      orderRefundId: 'refund-1',
      items: [{ orderItemId: 'item-archived', variantId: 'variant-archived', quantity: 2 }],
      createdByUserId: 'user-1',
    });

    expect(calls.map((c) => c.name)).not.toContain('batchConsumption.findMany');
    expect(restockedRows(calls)).toEqual([]);
  });

  it('nothing left to put back (already returned): no note', async () => {
    const { tx, calls } = buildFakeTx(
      [{ id: 'variant-archived', deletedAt: new Date() }],
      [
        sale('item-archived', 'variant-archived', 2),
        { type: 'RETURN_RESTOCK', orderItemId: 'item-archived', variantId: 'variant-archived', branchId: 'branch-1', quantityDelta: 2 },
      ],
    );

    await restockOrderInventoryData({
      tx,
      orderId: ORDER_ID,
      orderRefundId: 'refund-2',
      items: [{ orderItemId: 'item-archived', variantId: 'variant-archived', quantity: 2 }],
      createdByUserId: 'user-1',
    });

    expect(stockWarningsOf(calls)).toEqual([]);
  });

  it('holds the variants (FOR KEY SHARE, sorted) before reading whether they are archived', async () => {
    const { tx, calls } = buildFakeTx(
      [
        { id: 'variant-b', deletedAt: null },
        { id: 'variant-a', deletedAt: null },
      ],
      [sale('item-b', 'variant-b', 1), sale('item-a', 'variant-a', 1)],
    );

    await restockOrderInventoryData({
      tx,
      orderId: ORDER_ID,
      items: [
        { orderItemId: 'item-b', variantId: 'variant-b', quantity: 1 },
        { orderItemId: 'item-a', variantId: 'variant-a', quantity: 1 },
      ],
      createdByUserId: 'user-1',
    });

    const lock = calls.find((c) => {
      if (c.name !== '$executeRaw') return false;
      const [sql] = c.args as [{ sql: string }];
      return sql.sql.includes('FROM product_variants');
    });
    const [sql] = lock?.args as [{ sql: string; values: unknown[] }];
    expect(sql.sql).toContain('FOR KEY SHARE');
    expect(sql.values).toEqual(['variant-a', 'variant-b']);
  });
});
