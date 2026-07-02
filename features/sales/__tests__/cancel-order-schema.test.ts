/**
 * Unit tests for cancelOrderSchema (Task Group 1.1)
 *
 * Asserts required/optional fields and oneOf constraint.
 */
import { describe, expect, it } from 'vitest';

import { cancelOrderSchema } from '@/features/sales/schemas/order-management.schema';

describe('cancelOrderSchema', () => {
  it('fails with errors.required when stockReturnMode is undefined', async () => {
    await expect(
      cancelOrderSchema.validate({ stockReturnMode: undefined })
    ).rejects.toMatchObject({ message: 'errors.required' });
  });

  it('passes when reasonText is undefined or an empty string', async () => {
    await expect(
      cancelOrderSchema.validate({ stockReturnMode: 'RESTOCK_ALL', reasonText: undefined })
    ).resolves.toBeDefined();

    await expect(
      cancelOrderSchema.validate({ stockReturnMode: 'NONE', reasonText: '' })
    ).resolves.toBeDefined();
  });

  it('fails when stockReturnMode is outside the allowed values', async () => {
    await expect(
      cancelOrderSchema.validate({ stockReturnMode: 'RESTOCK_ITEMS' })
    ).rejects.toBeDefined();
  });
});
