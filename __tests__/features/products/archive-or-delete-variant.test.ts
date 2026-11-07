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
 */

import { describe, expect, it } from 'bun:test';

import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { archiveOrDeleteVariantData } from '@/features/products/data/archive-or-delete-variant.data';

const VARIANT_ID = 'variant-1';

interface FakeOptions {
  pendingOrder?: boolean;
  anyOrder?: boolean;
  blockingBatch?: boolean;
}

interface Call {
  name: string;
  args: unknown;
}

function buildFakeTx({ pendingOrder = false, anyOrder = false, blockingBatch = false }: FakeOptions) {
  const calls: Call[] = [];
  const record = (name: string, args: unknown) => calls.push({ name, args });

  const tx = {
    $executeRaw: async (...args: unknown[]) => {
      record('$executeRaw', args);
      return 1;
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

const WRITES = ['productBatch.deleteMany', 'productVariant.update', 'productVariant.delete'];

describe('archiveOrDeleteVariantData', () => {
  it('locks the variant row before any read', async () => {
    const { tx, calls } = buildFakeTx({});
    await archiveOrDeleteVariantData(tx, VARIANT_ID);

    expect(calls[0].name).toBe('$executeRaw');
    const [sql] = calls[0].args as [{ sql: string; values: unknown[] }];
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
    const writes = calls.filter((c) => WRITES.includes(c.name));
    expect(writes).toHaveLength(1);
    expect(writes[0].name).toBe('productVariant.update');
    const args = writes[0].args as { where: unknown; data: { deletedAt: unknown } };
    expect(args.where).toEqual({ id: VARIANT_ID });
    expect(args.data.deletedAt).toBeInstanceOf(Date);
  });
});
