/**
 * archiveOrDeleteVariantData — unit tests (no database).
 *
 * The function receives the transaction client, so each test hands it a
 * hand-built fake `tx` that records every call in order. Covers the bajo
 * "Borrar una variante sin ventas deja lotes huérfanos"
 * (agent-os/audits/sales-bajo-variant-delete-orphan-lots.md):
 * - a batch with units, a supplier claim or a PENDING report blocks both
 *   the hard delete and the archive (VARIANT_HAS_ACTIVE_BATCHES);
 * - a hard delete removes the remaining (empty) batches before the variant;
 * - the variant row is locked before anything is read.
 *
 * And the bajo "archivar una variante con stock lo deja inmóvil"
 * (agent-os/audits/sales-bajo-archived-variant-stock.md): archiving takes
 * every stock row with units to 0 with a VARIANT_ARCHIVED adjustment and
 * removes the rows; a hard delete leaves them to the cascade.
 *
 * And the bajo "borrar de verdad se lleva el historial de stock"
 * (agent-os/audits/sales-bajo-variant-hard-delete-history.md): a stock
 * movement counts as history too (archive, not delete), and archiving takes
 * the variant out of the campaigns that picked it.
 */

import { describe, expect, it } from 'bun:test';

import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { archiveOrDeleteVariantData } from '@/features/products/data/archive-or-delete-variant.data';

const VARIANT_ID = 'variant-1';

interface FakeStockRow {
  variant_id: string;
  branch_id: string;
  quantity: number;
}

interface FakeOptions {
  pendingOrder?: boolean;
  anyOrder?: boolean;
  blockingBatch?: boolean;
  anyMovement?: boolean;
  anyLike?: boolean;
  stockRows?: FakeStockRow[];
}

interface Call {
  name: string;
  args: unknown;
}

function buildFakeTx({ pendingOrder = false, anyOrder = false, blockingBatch = false, anyMovement = false, anyLike = false, stockRows = [] }: FakeOptions) {
  const calls: Call[] = [];
  const record = (name: string, args: unknown) => calls.push({ name, args });

  const tx = {
    $executeRaw: async (...args: unknown[]) => {
      const [sql] = args as [{ sql: string }];
      record(sql.sql.includes('UPDATE product_variants') ? 'archiveVariants' : '$executeRaw', args);
      return 1;
    },
    $queryRaw: async (...args: unknown[]) => {
      const [sql] = args as [{ sql: string }];
      if (sql.sql.includes('FROM branches')) {
        record('$queryRaw(branches)', args);
        return [];
      }
      record('$queryRaw', args);
      return stockRows;
    },
    inventoryMovement: {
      createMany: async (args: unknown) => {
        record('inventoryMovement.createMany', args);
        return { count: 1 };
      },
      findFirst: async (args: unknown) => {
        record('inventoryMovement.findFirst', args);
        return anyMovement ? { id: 'movement-1' } : null;
      },
    },
    productLike: {
      findFirst: async (args: unknown) => {
        record('productLike.findFirst', args);
        return anyLike ? { id: 'like-1' } : null;
      },
    },
    saleEventVariant: {
      deleteMany: async (args: unknown) => {
        record('saleEventVariant.deleteMany', args);
        return { count: 1 };
      },
    },
    variantInventory: {
      deleteMany: async (args: unknown) => {
        record('variantInventory.deleteMany', args);
        return { count: stockRows.length };
      },
    },
    orderItem: {
      findFirst: async (args: { where: { order?: unknown } }) => {
        const isPendingQuery = args.where.order !== undefined;
        record(isPendingQuery ? 'orderItem.findFirst(pending)' : 'orderItem.findFirst(any)', args);
        if (isPendingQuery) return pendingOrder ? { id: 'item-pending' } : null;
        return anyOrder ? { id: 'item-any' } : null;
      },
    },
    productBatch: {
      findFirst: async (args: unknown) => {
        record('productBatch.findFirst', args);
        return blockingBatch ? { id: 'batch-1' } : null;
      },
      deleteMany: async (args: unknown) => {
        record('productBatch.deleteMany', args);
        return { count: 1 };
      },
    },
    productVariant: {
      update: async (args: unknown) => {
        record('productVariant.update', args);
        return { id: VARIANT_ID };
      },
      delete: async (args: unknown) => {
        record('productVariant.delete', args);
        return { id: VARIANT_ID };
      },
    },
  };

  return { tx: tx as unknown as PrismaTransactionClient, calls };
}

async function rejectionOf(promise: Promise<unknown>): Promise<Error | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error as Error;
  }
}

function names(calls: Call[]) {
  return calls.map((c) => c.name);
}

const WRITES = [
  'productBatch.deleteMany',
  'archiveVariants',
  'productVariant.delete',
  'inventoryMovement.createMany',
  'variantInventory.deleteMany',
  'saleEventVariant.deleteMany',
];

describe('archiveOrDeleteVariantData', () => {
  it("locks every branch of the variant's store (FOR KEY SHARE, by id), then the variant row, before any read", async () => {
    const { tx, calls } = buildFakeTx({});
    await archiveOrDeleteVariantData(tx, VARIANT_ID);

    // sales-bajo-stock-lock-order.md: branch → variant → stock, like every stock writer
    expect(calls[0].name).toBe('$queryRaw(branches)');
    const [branches] = calls[0].args as [{ sql: string; values: unknown[] }];
    expect(branches.sql).toContain('FROM branches b WHERE b.store_id = (SELECT p.store_id FROM product_variants v');
    expect(branches.sql).toContain('ORDER BY b.id FOR KEY SHARE OF b');
    expect(branches.values).toEqual([VARIANT_ID]);

    expect(calls[1].name).toBe('$executeRaw');
    const [sql] = calls[1].args as [{ sql: string; values: unknown[] }];
    expect(sql.sql).toContain('FROM product_variants');
    expect(sql.sql).toContain('FOR UPDATE');
    expect(sql.values).toEqual([VARIANT_ID]);
  });

  it('an order in progress blocks with VARIANT_HAS_PENDING_ORDERS, without looking at batches or writing', async () => {
    const { tx, calls } = buildFakeTx({ pendingOrder: true, blockingBatch: true });
    const error = await rejectionOf(archiveOrDeleteVariantData(tx, VARIANT_ID));

    expect(error?.message).toBe(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_PENDING_ORDERS);
    expect(names(calls)).not.toContain('productBatch.findFirst');
    expect(names(calls).some((n) => WRITES.includes(n))).toBe(false);
  });

  it('no sales and a batch with units: blocks with VARIANT_HAS_ACTIVE_BATCHES, nothing deleted', async () => {
    const { tx, calls } = buildFakeTx({ blockingBatch: true });
    const error = await rejectionOf(archiveOrDeleteVariantData(tx, VARIANT_ID));

    expect(error?.message).toBe(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_ACTIVE_BATCHES);
    expect(names(calls).some((n) => WRITES.includes(n))).toBe(false);
  });

  it('with sales and a batch with units: blocks the archive too', async () => {
    const { tx, calls } = buildFakeTx({ anyOrder: true, blockingBatch: true });
    const error = await rejectionOf(archiveOrDeleteVariantData(tx, VARIANT_ID));

    expect(error?.message).toBe(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_ACTIVE_BATCHES);
    expect(names(calls).some((n) => WRITES.includes(n))).toBe(false);
  });

  it('the batch check covers units, a supplier claim and a PENDING report, scoped to the variant', async () => {
    const { tx, calls } = buildFakeTx({});
    await archiveOrDeleteVariantData(tx, VARIANT_ID);

    const check = calls.find((c) => c.name === 'productBatch.findFirst');
    expect(check?.args).toEqual({
      where: {
        variantId: VARIANT_ID,
        OR: [
          { quantity: { gt: 0 } },
          { holdStatus: { not: null } },
          { adjustments: { some: { status: 'PENDING' } } },
        ],
      },
      select: { id: true },
    });
  });

  it('no sales and nothing blocking: deletes the batches first, then the variant', async () => {
    const { tx, calls } = buildFakeTx({});
    const result = await archiveOrDeleteVariantData(tx, VARIANT_ID);

    expect(result).toBe('deleted');
    const writes = calls.filter((c) => WRITES.includes(c.name));
    expect(writes).toEqual([
      { name: 'productBatch.deleteMany', args: { where: { variantId: VARIANT_ID } } },
      { name: 'productVariant.delete', args: { where: { id: VARIANT_ID } } },
    ]);
  });

  it('with sales and nothing blocking: archives, keeps the batches', async () => {
    const { tx, calls } = buildFakeTx({ anyOrder: true });
    const result = await archiveOrDeleteVariantData(tx, VARIANT_ID);

    expect(result).toBe('archived');
    expect(names(calls)).not.toContain('productBatch.deleteMany');
    // deletedAt, and the SKU freed: rewritten to <sku>~del~<id>, original kept in deleted_sku
    const archive = calls.find((c) => c.name === 'archiveVariants');
    const [sql] = archive?.args as [{ sql: string; values: unknown[] }];
    expect(sql.sql).toContain('deleted_at = COALESCE(deleted_at, NOW())');
    expect(sql.sql).toContain('deleted_sku = sku');
    expect(sql.sql).toContain('deleted_sku IS NULL');
    expect(sql.values).toEqual(['~del~', VARIANT_ID]);
  });

  it('with sales: takes every stock row with units to 0 (VARIANT_ARCHIVED adjustment), removes the rows, then archives', async () => {
    const { tx, calls } = buildFakeTx({
      anyOrder: true,
      stockRows: [
        { variant_id: VARIANT_ID, branch_id: 'branch-a', quantity: 3 },
        { variant_id: VARIANT_ID, branch_id: 'branch-b', quantity: 0 },
        { variant_id: VARIANT_ID, branch_id: 'branch-c', quantity: 2 },
      ],
    });
    await archiveOrDeleteVariantData(tx, VARIANT_ID, 'user-1');

    // The stock rows are locked in (variant_id, branch_id) order
    const lock = calls.find((c) => c.name === '$queryRaw');
    const [sql] = lock?.args as [{ sql: string; values: unknown[] }];
    expect(sql.sql).toContain('FROM variant_inventory');
    expect(sql.sql).toContain('ORDER BY variant_id, branch_id');
    expect(sql.sql).toContain('FOR UPDATE');
    expect(sql.values).toEqual([VARIANT_ID]);

    const writes = calls.filter((c) => WRITES.includes(c.name));
    expect(writes.map((w) => w.name)).toEqual([
      'inventoryMovement.createMany',
      'variantInventory.deleteMany',
      'archiveVariants',
      'saleEventVariant.deleteMany',
    ]);
    expect(writes[0].args).toEqual({
      data: [
        {
          variantId: VARIANT_ID,
          branchId: 'branch-a',
          type: 'MANUAL_ADJUSTMENT',
          quantityDelta: -3,
          createdByUserId: 'user-1',
          metadata: { reason: 'VARIANT_ARCHIVED', previousQuantity: 3, newQuantity: 0 },
        },
        {
          variantId: VARIANT_ID,
          branchId: 'branch-c',
          type: 'MANUAL_ADJUSTMENT',
          quantityDelta: -2,
          createdByUserId: 'user-1',
          metadata: { reason: 'VARIANT_ARCHIVED', previousQuantity: 2, newQuantity: 0 },
        },
      ],
    });
    expect(writes[1].args).toEqual({ where: { variantId: { in: [VARIANT_ID] } } });
  });

  it('with sales and every row already at 0: no adjustment, the rows still go', async () => {
    const { tx, calls } = buildFakeTx({
      anyOrder: true,
      stockRows: [{ variant_id: VARIANT_ID, branch_id: 'branch-a', quantity: 0 }],
    });
    await archiveOrDeleteVariantData(tx, VARIANT_ID);

    expect(names(calls)).not.toContain('inventoryMovement.createMany');
    expect(names(calls)).toContain('variantInventory.deleteMany');
  });

  it('a hard delete leaves the stock rows to the cascade: no adjustment, no stock lock', async () => {
    const { tx, calls } = buildFakeTx({
      stockRows: [{ variant_id: VARIANT_ID, branch_id: 'branch-a', quantity: 4 }],
    });
    await archiveOrDeleteVariantData(tx, VARIANT_ID);

    expect(names(calls)).not.toContain('$queryRaw');
    expect(names(calls)).not.toContain('inventoryMovement.createMany');
    expect(names(calls)).not.toContain('variantInventory.deleteMany');
  });

  it('blocked (order in progress or batches): the stock is not touched', async () => {
    for (const options of [{ anyOrder: true, pendingOrder: true }, { anyOrder: true, blockingBatch: true }]) {
      const { tx, calls } = buildFakeTx({
        ...options,
        stockRows: [{ variant_id: VARIANT_ID, branch_id: 'branch-a', quantity: 4 }],
      });
      await rejectionOf(archiveOrDeleteVariantData(tx, VARIANT_ID));
      expect(names(calls)).not.toContain('$queryRaw');
      expect(names(calls).some((n) => WRITES.includes(n))).toBe(false);
    }
  });

  it('no sales but a stock movement: archives instead of deleting (the cascade would wipe the history)', async () => {
    const { tx, calls } = buildFakeTx({
      anyMovement: true,
      stockRows: [{ variant_id: VARIANT_ID, branch_id: 'branch-a', quantity: 3 }],
    });
    const result = await archiveOrDeleteVariantData(tx, VARIANT_ID, 'user-1');

    expect(result).toBe('archived');
    expect(calls.find((c) => c.name === 'inventoryMovement.findFirst')?.args).toEqual({
      where: { variantId: VARIANT_ID },
      select: { id: true },
    });
    expect(names(calls)).not.toContain('productVariant.delete');
    expect(names(calls)).not.toContain('productBatch.deleteMany');
    const writes = calls.filter((c) => WRITES.includes(c.name));
    expect(writes.map((w) => w.name)).toEqual([
      'inventoryMovement.createMany',
      'variantInventory.deleteMany',
      'archiveVariants',
      'saleEventVariant.deleteMany',
    ]);
    expect((writes[0].args as { data: Array<{ metadata: { reason: string } }> }).data[0].metadata.reason).toBe('VARIANT_ARCHIVED');
  });

  it('no sales, no movement, but liked: archives, so the likes keep counting', async () => {
    const { tx, calls } = buildFakeTx({ anyLike: true });
    const result = await archiveOrDeleteVariantData(tx, VARIANT_ID, 'user-1');

    expect(result).toBe('archived');
    expect(names(calls)).not.toContain('productVariant.delete');
    expect(calls.find((c) => c.name === 'productLike.findFirst')?.args).toEqual({
      where: { variantId: VARIANT_ID },
      select: { id: true },
    });
  });

  it('with sales or a movement the likes are not even looked up', async () => {
    const withSales = buildFakeTx({ anyOrder: true });
    await archiveOrDeleteVariantData(withSales.tx, VARIANT_ID);
    const withMovement = buildFakeTx({ anyMovement: true });
    await archiveOrDeleteVariantData(withMovement.tx, VARIANT_ID);

    expect(names(withSales.calls)).not.toContain('productLike.findFirst');
    expect(names(withMovement.calls)).not.toContain('productLike.findFirst');
  });

  it('archiving takes the variant out of the campaigns that picked it', async () => {
    const { tx, calls } = buildFakeTx({ anyOrder: true });
    await archiveOrDeleteVariantData(tx, VARIANT_ID);

    expect(calls.find((c) => c.name === 'saleEventVariant.deleteMany')?.args).toEqual({ where: { variantId: VARIANT_ID } });
  });

  it('with sales the movements are not even looked up', async () => {
    const { tx, calls } = buildFakeTx({ anyOrder: true });
    await archiveOrDeleteVariantData(tx, VARIANT_ID);

    expect(names(calls)).not.toContain('inventoryMovement.findFirst');
  });

  it('no sales and no movement: hard delete, campaign rows left to the cascade', async () => {
    const { tx, calls } = buildFakeTx({});
    const result = await archiveOrDeleteVariantData(tx, VARIANT_ID);

    expect(result).toBe('deleted');
    expect(names(calls)).toContain('inventoryMovement.findFirst');
    expect(names(calls)).toContain('productLike.findFirst');
    expect(names(calls)).not.toContain('saleEventVariant.deleteMany');
  });
});
