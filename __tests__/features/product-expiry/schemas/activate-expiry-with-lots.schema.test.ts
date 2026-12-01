/**
 * Schemas of the activation with initial lots, and the limits they use
 *
 * The date is a text YYYY-MM-DD; that it is a real day and not in the past is validateInitialLots'
 * job, so the schema only checks the format.
 */

import { describe, expect, it } from 'bun:test';

import {
  EXPIRY_ACTIVATION_BATCH_CODE_MAX_LENGTH,
  EXPIRY_ACTIVATION_MAX_GAPS,
  EXPIRY_ACTIVATION_MAX_LOTS,
  EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP,
} from '@/features/product-expiry/constants/expiry-activation.constants';
import {
  activateExpiryWithLotsSchema,
  getExpiryActivationPreviewSchema,
} from '@/features/product-expiry/schemas/product-expiry.schema';
import { IMPORT_MAX_VARIANTS_PER_PRODUCT } from '@/features/product-import/constants/product-import.constants';

const validGap = { variantId: 'v1', branchId: 'b1', stock: 10, lots: 0 };
const validLot = { variantId: 'v1', branchId: 'b1', quantity: 10, expiryDate: '2026-12-31' };

function valid(overrides: Record<string, unknown> = {}) {
  return { productId: 'p1', expectedGaps: [validGap], lots: [validLot], ...overrides };
}

async function accepts(input: unknown): Promise<boolean> {
  try {
    await activateExpiryWithLotsSchema.validate(input);
    return true;
  } catch {
    return false;
  }
}

describe('expiry activation constants', () => {
  it('MAX_GAPS and MAX_LOTS cover 250 variants in 4 branches', () => {
    expect(EXPIRY_ACTIVATION_MAX_GAPS).toBeGreaterThanOrEqual(IMPORT_MAX_VARIANTS_PER_PRODUCT * 4);
    expect(EXPIRY_ACTIVATION_MAX_LOTS).toBeGreaterThanOrEqual(IMPORT_MAX_VARIANTS_PER_PRODUCT * 4);
  });

  it('are 1000, as the spec says', () => {
    expect(EXPIRY_ACTIVATION_MAX_GAPS).toBe(1000);
    expect(EXPIRY_ACTIVATION_MAX_LOTS).toBe(1000);
  });

  it('a gap can be split into 50 lots, and a code is up to 100 characters', () => {
    expect(EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP).toBe(50);
    expect(EXPIRY_ACTIVATION_BATCH_CODE_MAX_LENGTH).toBe(100);
  });
});

describe('getExpiryActivationPreviewSchema', () => {
  it('accepts a product id', async () => {
    expect(await getExpiryActivationPreviewSchema.validate({ productId: 'p1' })).toEqual({ productId: 'p1' });
  });

  it('rejects a missing or empty product id', async () => {
    expect(await getExpiryActivationPreviewSchema.isValid({})).toBe(false);
    expect(await getExpiryActivationPreviewSchema.isValid({ productId: '' })).toBe(false);
  });
});

describe('activateExpiryWithLotsSchema', () => {
  it('accepts a complete valid input', async () => {
    expect(await accepts(valid())).toBe(true);
  });

  it('accepts a batch code, null and none', async () => {
    expect(await accepts(valid({ lots: [{ ...validLot, batchCode: 'LOT-1' }] }))).toBe(true);
    expect(await accepts(valid({ lots: [{ ...validLot, batchCode: null }] }))).toBe(true);
    expect(await accepts(valid())).toBe(true);
  });

  it('trims the batch code', async () => {
    const result = await activateExpiryWithLotsSchema.validate(valid({ lots: [{ ...validLot, batchCode: '  LOT-1  ' }] }));
    expect(result.lots[0].batchCode).toBe('LOT-1');
  });

  it('accepts a batch code of exactly 100 characters and rejects 101', async () => {
    expect(await accepts(valid({ lots: [{ ...validLot, batchCode: 'x'.repeat(100) }] }))).toBe(true);
    expect(await accepts(valid({ lots: [{ ...validLot, batchCode: 'x'.repeat(101) }] }))).toBe(false);
  });

  describe('required fields', () => {
    it.each(['productId', 'expectedGaps', 'lots'])('rejects input without %s', async (field) => {
      const input: Record<string, unknown> = valid();
      delete input[field];
      expect(await accepts(input)).toBe(false);
    });

    it.each(['variantId', 'branchId', 'quantity', 'expiryDate'])('rejects a lot without %s', async (field) => {
      const lotWithout: Record<string, unknown> = { ...validLot };
      delete lotWithout[field];
      expect(await accepts(valid({ lots: [lotWithout] }))).toBe(false);
    });

    it.each(['variantId', 'branchId', 'stock', 'lots'])('rejects an expected gap without %s', async (field) => {
      const gapWithout: Record<string, unknown> = { ...validGap };
      delete gapWithout[field];
      expect(await accepts(valid({ expectedGaps: [gapWithout] }))).toBe(false);
    });

    it('rejects an empty product id', async () => {
      expect(await accepts(valid({ productId: '' }))).toBe(false);
    });
  });

  describe('lots', () => {
    it('rejects an empty list of lots', async () => {
      expect(await accepts(valid({ lots: [] }))).toBe(false);
    });

    it('accepts exactly MAX_LOTS lots and rejects one more', async () => {
      expect(await accepts(valid({ lots: Array.from({ length: EXPIRY_ACTIVATION_MAX_LOTS }, () => validLot) }))).toBe(true);
      expect(await accepts(valid({ lots: Array.from({ length: EXPIRY_ACTIVATION_MAX_LOTS + 1 }, () => validLot) }))).toBe(
        false,
      );
    });

    it.each([0, -1, 1.5])('rejects quantity %p', async (quantity) => {
      expect(await accepts(valid({ lots: [{ ...validLot, quantity }] }))).toBe(false);
    });

    it('rejects NaN as quantity', async () => {
      expect(await accepts(valid({ lots: [{ ...validLot, quantity: Number.NaN }] }))).toBe(false);
    });

    it('accepts quantity 1', async () => {
      expect(await accepts(valid({ lots: [{ ...validLot, quantity: 1 }] }))).toBe(true);
    });
  });

  describe('expiry date format', () => {
    it.each(['2026-1-5', '31/12/2026', '2026/12/31', '', 'tomorrow', '2026-12-31T00:00:00.000Z', ' 2026-12-31'])(
      'rejects %p',
      async (expiryDate) => {
        expect(await accepts(valid({ lots: [{ ...validLot, expiryDate }] }))).toBe(false);
      },
    );

    it('accepts YYYY-MM-DD', async () => {
      expect(await accepts(valid({ lots: [{ ...validLot, expiryDate: '2027-01-02' }] }))).toBe(true);
    });

    it('leaves the real-day and not-in-the-past checks to validateInitialLots (the schema only checks the shape)', async () => {
      expect(await accepts(valid({ lots: [{ ...validLot, expiryDate: '2026-02-30' }] }))).toBe(true);
      expect(await accepts(valid({ lots: [{ ...validLot, expiryDate: '2000-01-01' }] }))).toBe(true);
    });

    it('does not turn the date into a Date (it stays text)', async () => {
      const result = await activateExpiryWithLotsSchema.validate(valid());
      expect(result.lots[0].expiryDate).toBe('2026-12-31');
    });
  });

  describe('expected gaps', () => {
    it('accepts an empty list (the server then answers STOCK_LOT_GAP_CHANGED)', async () => {
      expect(await accepts(valid({ expectedGaps: [] }))).toBe(true);
    });

    it('accepts exactly MAX_GAPS and rejects one more', async () => {
      expect(await accepts(valid({ expectedGaps: Array.from({ length: EXPIRY_ACTIVATION_MAX_GAPS }, () => validGap) }))).toBe(
        true,
      );
      expect(
        await accepts(valid({ expectedGaps: Array.from({ length: EXPIRY_ACTIVATION_MAX_GAPS + 1 }, () => validGap) })),
      ).toBe(false);
    });

    it('rejects decimal stock or lots and negative lots', async () => {
      expect(await accepts(valid({ expectedGaps: [{ ...validGap, stock: 1.5 }] }))).toBe(false);
      expect(await accepts(valid({ expectedGaps: [{ ...validGap, lots: 0.5 }] }))).toBe(false);
      expect(await accepts(valid({ expectedGaps: [{ ...validGap, lots: -1 }] }))).toBe(false);
    });

    it('accepts negative stock (the server decides what to do with it)', async () => {
      expect(await accepts(valid({ expectedGaps: [{ ...validGap, stock: -3 }] }))).toBe(true);
    });
  });
});
