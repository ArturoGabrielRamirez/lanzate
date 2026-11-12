import { describe, expect, it } from 'bun:test';

import { updateStoreCashSettingsSchema } from '@/features/cash-registers/schemas/store-cash-settings.schema';

const validSettings = {
  storeId: 'store-1',
  mode: 'OPTIONAL' as const,
  closeTolerance: 0,
  blindClose: false,
  largeExpenseThreshold: null,
};

describe('updateStoreCashSettingsSchema', () => {
  it('accepts a zero close tolerance and keeps an empty expense threshold disabled as null', async () => {
    const parsed = await updateStoreCashSettingsSchema.validate(validSettings);
    const positiveTolerance = await updateStoreCashSettingsSchema.validate({
      ...validSettings,
      closeTolerance: 500,
    });

    expect(parsed.closeTolerance).toBe(0);
    expect(positiveTolerance.closeTolerance).toBe(500);
    expect(parsed.largeExpenseThreshold).toBeNull();
  });

  it('rejects a negative close tolerance', async () => {
    await expect(
      updateStoreCashSettingsSchema.validate({ ...validSettings, closeTolerance: -0.01 }),
    ).rejects.toThrow();
  });

  it('does not treat a zero expense threshold as empty; zero is invalid, null is the off state', async () => {
    await expect(
      updateStoreCashSettingsSchema.validate({ ...validSettings, largeExpenseThreshold: 0 }),
    ).rejects.toThrow();
  });
});
