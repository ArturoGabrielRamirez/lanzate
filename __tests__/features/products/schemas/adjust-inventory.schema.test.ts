/**
 * adjustInventorySchema Tests
 *
 * A stock adjustment is a whole number of units in or out of a branch, never zero, with an
 * optional note that is not too long.
 */

import { describe, it, expect } from 'bun:test';

import { adjustInventorySchema } from '@/features/products/schemas/adjust-inventory.schema';

const valid = { variantId: 'v1', branchId: 'b1', delta: 5 };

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
    await expect(adjustInventorySchema.validate({ delta: 5 })).rejects.toBeDefined();
  });

  it('accepts a note, and rejects one that is too long', async () => {
    await expect(adjustInventorySchema.validate({ ...valid, reason: 'llegó mercadería' })).resolves.toBeDefined();
    await expect(adjustInventorySchema.validate({ ...valid, reason: 'x'.repeat(201) })).rejects.toBeDefined();
  });
});
