/**
 * archiveOrDeleteProductData — unit tests (no database).
 *
 * "Eliminar producto" on a product with sales archives it
 * (agent-os/audits/sales-bajo-archived-variant-stock.md, decision 4):
 * - an order in progress (QUOTE/OPEN) or batches with units, a supplier claim
 *   or a PENDING report block it, like archiving a variant;
 * - otherwise every variant's stock goes to 0 (PRODUCT_DELETED adjustment per
 *   row with units), the rows go, and the product is archived;
 * - never sold: hard delete, the stock is left to the cascade — but batches
 *   with units, a claim or a pending report block it too, like a variant's
 *   (sales-bajo-product-delete-lots-and-batch-lock.md);
 * - the product row, then its variants, are locked before anything is read;
 *   an already deleted product is NOT_FOUND;
 * - archiving also archives every variant and frees its SKU (once, in SQL,
 *   no second stock adjustment) and marks the product deleted (`deletedAt`).
 *
 * And the bajo "borrar de verdad se lleva el historial de stock"
 * (agent-os/audits/sales-bajo-variant-hard-delete-history.md): a stock
 * movement on any variant counts as history too (archive, not delete), and
 * archiving takes the product and its variants out of every campaign.
 *
 * A like counts as history as well: likes keep counting after the product is gone
 * (`ProductLike.product` is `onDelete: Restrict`), so a liked product is archived.
 *
 * The function receives `tx`, so each test hands it a hand-built fake that
 * records every call in order.
 */

import { describe, expect, it } from 'bun:test';

import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { archiveOrDeleteProductData } from '@/features/products/data/archive-or-delete-product.data';

const PRODUCT_ID = 'product-1';

interface FakeOptions {
  alreadyDeleted?: boolean;
  anyOrder?: boolean;
  pendingOrder?: boolean;
  blockingBatch?: boolean;
  anyMovement?: boolean;
  anyLike?: boolean;
  stockRows?: Array<{ variant_id: string; branch_id: string; quantity: number }>;
}

interface Call {
  name: string;
  args: unknown;
}

function buildFakeTx({ alreadyDeleted = false, anyOrder = false, pendingOrder = false, blockingBatch = false, anyMovement = false, anyLike = false, stockRows = [] }: FakeOptions) {
  const calls: Call[] = [];
  const record = (name: string, args: unknown) => calls.push({ name, args });

  const tx = {
    $queryRaw: async (...args: unknown[]) => {
      const [sql] = args as [{ sql: string }];
      if (sql.sql.includes('FROM branches')) {
        record('$queryRaw(branches)', args);
        return [];
      }
      if (sql.sql.includes('FROM products')) {
        record('$queryRaw(product)', args);
        return [{ deleted_at: alreadyDeleted ? new Date() : null }];
      }
      if (sql.sql.includes('FROM product_variants')) {
        record('$queryRaw(variants)', args);
        return [{ id: 'variant-a' }, { id: 'variant-b' }];
      }
      record('$queryRaw(stock)', args);
      return stockRows;
    },
    $executeRaw: async (...args: unknown[]) => {
      record('archiveVariants', args);
      return 2;
    },
    orderItem: {
      findFirst: async (args: { where: { order?: unknown } }) => {
        const isPending = args.where.order !== undefined;
        record(isPending ? 'orderItem.findFirst(pending)' : 'orderItem.findFirst(any)', args);
        if (isPending) return pendingOrder ? { id: 'item-pending' } : null;
        return anyOrder ? { id: 'item-any' } : null;
      },
    },
    productBatch: {
      findFirst: async (args: unknown) => {
        record('productBatch.findFirst', args);
        return blockingBatch ? { id: 'batch-1' } : null;
      },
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
    saleEventProduct: {
      deleteMany: async (args: unknown) => {
        record('saleEventProduct.deleteMany', args);
        return { count: 1 };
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
    product: {
      update: async (args: unknown) => {
        record('product.update', args);
        return { id: PRODUCT_ID };
      },
      delete: async (args: unknown) => {
        record('product.delete', args);
        return { id: PRODUCT_ID };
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

const names = (calls: Call[]) => calls.map((c) => c.name);
const WRITES = [
  'inventoryMovement.createMany',
  'variantInventory.deleteMany',
  'archiveVariants',
  'product.update',
  'product.delete',
  'saleEventProduct.deleteMany',
  'saleEventVariant.deleteMany',
];

describe('archiveOrDeleteProductData', () => {
  it("locks the store's branches (FOR KEY SHARE), the product row, then its variants (FOR UPDATE, by id), before any read", async () => {
    const { tx, calls } = buildFakeTx({});
    await archiveOrDeleteProductData(tx, PRODUCT_ID);

    // sales-bajo-stock-lock-order.md: branch → product → variant → stock, like every stock writer
    expect(calls[0].name).toBe('$queryRaw(branches)');
    const [branchesSql] = calls[0].args as [{ sql: string; values: unknown[] }];
    expect(branchesSql.sql).toContain('FROM branches b WHERE b.store_id = (SELECT p.store_id FROM products p WHERE p.id = ?)');
    expect(branchesSql.sql).toContain('ORDER BY b.id FOR KEY SHARE OF b');
    expect(branchesSql.values).toEqual([PRODUCT_ID]);
    expect(calls[1].name).toBe('$queryRaw(product)');
    const [productSql] = calls[1].args as [{ sql: string; values: unknown[] }];
    expect(productSql.sql).toContain('FOR UPDATE');
    expect(productSql.values).toEqual([PRODUCT_ID]);
    expect(calls[2].name).toBe('$queryRaw(variants)');
    const [sql] = calls[2].args as [{ sql: string; values: unknown[] }];
    expect(sql.sql).toContain('ORDER BY id FOR UPDATE');
    expect(sql.values).toEqual([PRODUCT_ID]);
  });

  it('an already deleted product: NOT_FOUND, nothing written', async () => {
    const { tx, calls } = buildFakeTx({ alreadyDeleted: true, anyOrder: true });
    const error = await rejectionOf(archiveOrDeleteProductData(tx, PRODUCT_ID));

    expect(error?.message).toBe(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    expect(names(calls).some((n) => WRITES.includes(n))).toBe(false);
  });

  it('never sold: hard delete, the stock is left to the cascade', async () => {
    const { tx, calls } = buildFakeTx({ stockRows: [{ variant_id: 'variant-a', branch_id: 'b1', quantity: 4 }] });
    const result = await archiveOrDeleteProductData(tx, PRODUCT_ID);

    expect(result).toBe('deleted');
    expect(calls.filter((c) => WRITES.includes(c.name))).toEqual([
      { name: 'product.delete', args: { where: { id: PRODUCT_ID } } },
    ]);
  });

  it('never sold but with batches with units, a claim or a pending report: PRODUCT_DELETE_HAS_ACTIVE_BATCHES, not deleted', async () => {
    const { tx, calls } = buildFakeTx({ blockingBatch: true });
    const error = await rejectionOf(archiveOrDeleteProductData(tx, PRODUCT_ID));

    expect(error?.message).toBe(PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_ACTIVE_BATCHES);
    expect(names(calls).some((n) => WRITES.includes(n))).toBe(false);
  });

  it('checks the batches before deciding between deleting and archiving', async () => {
    const { tx, calls } = buildFakeTx({});
    await archiveOrDeleteProductData(tx, PRODUCT_ID);

    const order = names(calls);
    expect(order.indexOf('productBatch.findFirst')).toBeGreaterThan(-1);
    expect(order.indexOf('productBatch.findFirst')).toBeLessThan(order.indexOf('orderItem.findFirst(any)'));
    expect(order.at(-1)).toBe('product.delete');
  });

  it('with sales and an order in progress: PRODUCT_DELETE_HAS_PENDING_ORDERS, nothing written', async () => {
    const { tx, calls } = buildFakeTx({ anyOrder: true, pendingOrder: true });
    const error = await rejectionOf(archiveOrDeleteProductData(tx, PRODUCT_ID));

    expect(error?.message).toBe(PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_PENDING_ORDERS);
    expect(names(calls).some((n) => WRITES.includes(n))).toBe(false);
  });

  it('with sales and batches with units, a claim or a pending report: PRODUCT_DELETE_HAS_ACTIVE_BATCHES', async () => {
    const { tx, calls } = buildFakeTx({ anyOrder: true, blockingBatch: true });
    const error = await rejectionOf(archiveOrDeleteProductData(tx, PRODUCT_ID));

    expect(error?.message).toBe(PRODUCT_ERROR_MESSAGES.PRODUCT_DELETE_HAS_ACTIVE_BATCHES);
    expect(names(calls).some((n) => WRITES.includes(n))).toBe(false);
    expect(calls.find((c) => c.name === 'productBatch.findFirst')?.args).toEqual({
      where: {
        productId: PRODUCT_ID,
        OR: [
          { quantity: { gt: 0 } },
          { holdStatus: { not: null } },
          { adjustments: { some: { status: 'PENDING' } } },
        ],
      },
      select: { id: true },
    });
  });

  it('with sales and nothing blocking: every variant stock to 0 (PRODUCT_DELETED), rows removed, then archived', async () => {
    const { tx, calls } = buildFakeTx({
      anyOrder: true,
      stockRows: [
        { variant_id: 'variant-a', branch_id: 'b1', quantity: 3 },
        { variant_id: 'variant-b', branch_id: 'b1', quantity: 0 },
      ],
    });
    const result = await archiveOrDeleteProductData(tx, PRODUCT_ID, 'user-1');

    expect(result).toBe('archived');
    const stockLock = calls.find((c) => c.name === '$queryRaw(stock)');
    const [sql] = stockLock?.args as [{ sql: string; values: unknown[] }];
    expect(sql.values).toEqual(['variant-a', 'variant-b']);

    const writes = calls.filter((c) => WRITES.includes(c.name));
    expect(writes.map((w) => w.name)).toEqual([
      'inventoryMovement.createMany',
      'variantInventory.deleteMany',
      'archiveVariants',
      'saleEventProduct.deleteMany',
      'saleEventVariant.deleteMany',
      'product.update',
    ]);
    expect(writes[0].args).toEqual({
      data: [{
        variantId: 'variant-a',
        branchId: 'b1',
        type: 'MANUAL_ADJUSTMENT',
        quantityDelta: -3,
        createdByUserId: 'user-1',
        metadata: { reason: 'PRODUCT_DELETED', previousQuantity: 3, newQuantity: 0 },
      }],
    });
    expect(writes[1].args).toEqual({ where: { variantId: { in: ['variant-a', 'variant-b'] } } });
    // Every variant of the product archived with its SKU freed — a single SQL update, no second adjustment
    const [archiveSql] = writes[2].args as [{ sql: string; values: unknown[] }];
    expect(archiveSql.sql).toContain('product_id =');
    expect(archiveSql.sql).toContain('deleted_sku = sku');
    expect(archiveSql.sql).toContain('deleted_sku IS NULL');
    expect(archiveSql.values).toEqual(['~del~', PRODUCT_ID]);
    expect(names(calls).filter((n) => n === 'inventoryMovement.createMany')).toHaveLength(1);

    const update = writes[5].args as { where: unknown; data: { status: string; deletedAt: unknown } };
    expect(update.where).toEqual({ id: PRODUCT_ID });
    expect(update.data.status).toBe('ARCHIVED');
    expect(update.data.deletedAt).toBeInstanceOf(Date);
  });

  it('never sold but a variant has a stock movement: archives (the cascade would wipe the history)', async () => {
    const { tx, calls } = buildFakeTx({
      anyMovement: true,
      stockRows: [{ variant_id: 'variant-a', branch_id: 'b1', quantity: 2 }],
    });
    const result = await archiveOrDeleteProductData(tx, PRODUCT_ID, 'user-1');

    expect(result).toBe('archived');
    expect(names(calls)).not.toContain('product.delete');
    expect(calls.find((c) => c.name === 'inventoryMovement.findFirst')?.args).toEqual({
      where: { variant: { productId: PRODUCT_ID } },
      select: { id: true },
    });
    const writes = calls.filter((c) => WRITES.includes(c.name));
    expect(writes.map((w) => w.name)).toEqual([
      'inventoryMovement.createMany',
      'variantInventory.deleteMany',
      'archiveVariants',
      'saleEventProduct.deleteMany',
      'saleEventVariant.deleteMany',
      'product.update',
    ]);
    expect((writes[0].args as { data: Array<{ metadata: { reason: string } }> }).data[0].metadata.reason).toBe('PRODUCT_DELETED');
  });

  it('never sold, no movement, but liked: archives, so the likes keep counting', async () => {
    const { tx, calls } = buildFakeTx({ anyLike: true });
    const result = await archiveOrDeleteProductData(tx, PRODUCT_ID, 'user-1');

    expect(result).toBe('archived');
    expect(names(calls)).not.toContain('product.delete');
    expect(calls.find((c) => c.name === 'productLike.findFirst')?.args).toEqual({
      where: { productId: PRODUCT_ID },
      select: { id: true },
    });
    expect(calls.find((c) => c.name === 'product.update')?.args).toMatchObject({
      where: { id: PRODUCT_ID },
      data: { status: 'ARCHIVED' },
    });
  });

  it('with sales or a movement the likes are not even looked up', async () => {
    const withSales = buildFakeTx({ anyOrder: true });
    await archiveOrDeleteProductData(withSales.tx, PRODUCT_ID);
    const withMovement = buildFakeTx({ anyMovement: true });
    await archiveOrDeleteProductData(withMovement.tx, PRODUCT_ID);

    expect(names(withSales.calls)).not.toContain('productLike.findFirst');
    expect(names(withMovement.calls)).not.toContain('productLike.findFirst');
  });

  it('archiving takes the product and its variants out of every campaign', async () => {
    const { tx, calls } = buildFakeTx({ anyOrder: true });
    await archiveOrDeleteProductData(tx, PRODUCT_ID);

    expect(calls.find((c) => c.name === 'saleEventProduct.deleteMany')?.args).toEqual({ where: { productId: PRODUCT_ID } });
    expect(calls.find((c) => c.name === 'saleEventVariant.deleteMany')?.args).toEqual({
      where: { variant: { productId: PRODUCT_ID } },
    });
  });

  it('with sales the movements are not even looked up', async () => {
    const { tx, calls } = buildFakeTx({ anyOrder: true });
    await archiveOrDeleteProductData(tx, PRODUCT_ID);

    expect(names(calls)).not.toContain('inventoryMovement.findFirst');
  });

  it('no sales and no movement: hard delete, campaign rows left to the cascade', async () => {
    const { tx, calls } = buildFakeTx({});
    const result = await archiveOrDeleteProductData(tx, PRODUCT_ID);

    expect(result).toBe('deleted');
    expect(names(calls)).toContain('inventoryMovement.findFirst');
    expect(names(calls)).toContain('productLike.findFirst');
    expect(names(calls)).not.toContain('saleEventProduct.deleteMany');
    expect(names(calls)).not.toContain('saleEventVariant.deleteMany');
  });
});
