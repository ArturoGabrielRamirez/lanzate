/**
 * adjustInventorySchema Tests
 *
 * A stock adjustment is a whole number of units in or out of a branch, never zero, with a
 * required reason (one of STOCK_ADJUSTMENT_REASONS) and an optional note that is not too long.
 */

import { describe, it, expect } from 'bun:test';

import { adjustInventorySchema } from '@/features/products/schemas/adjust-inventory.schema';

const valid = { variantId: 'v1', branchId: 'b1', delta: 5, reason: 'STOCK_RECEIVED' };

describe('adjustInventorySchema', () => {
  it('accepts units in and units out', async () => {
    await expect(adjustInventorySchema.validate(valid)).resolves.toBeDefined();
    await expect(adjustInventorySchema.validate({ ...valid, delta: -3 })).resolves.toBeDefined();
  });

  it('rejects zero, decimals and what is not a number', async () => {
    await expect(adjustInventorySchema.validate({ ...valid, delta: 0 })).rejects.toBeDefined();
    await expect(adjustInventorySchema.validate({ ...valid, delta: 1.5 })).rejects.toBeDefined();
    await expect(adjustInventorySchema.validate({ ...valid, delta: 'muchas' })).rejects.toBeDefined();
  });

  it('rejects an absurd number of units', async () => {
    await expect(adjustInventorySchema.validate({ ...valid, delta: 1000001 })).rejects.toBeDefined();
  });

  it('needs the variant and the branch', async () => {
    await expect(adjustInventorySchema.validate({ delta: 5, reason: 'STOCK_RECEIVED' })).rejects.toBeDefined();
  });

  it('needs a reason, and rejects one that is not in the fixed list', async () => {
    await expect(adjustInventorySchema.validate({ variantId: 'v1', branchId: 'b1', delta: 5 })).rejects.toBeDefined();
    await expect(adjustInventorySchema.validate({ ...valid, reason: 'llegó mercadería' })).rejects.toBeDefined();
  });

  it('accepts a note, and rejects one that is too long', async () => {
    await expect(adjustInventorySchema.validate({ ...valid, note: 'llegó mercadería' })).resolves.toBeDefined();
    await expect(adjustInventorySchema.validate({ ...valid, note: 'x'.repeat(501) })).rejects.toBeDefined();
  });
});
