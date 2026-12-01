/**
 * validateInitialLots, computeDeclarableAmount and computeBlockingCause
 *
 * Pure rules of the activation with initial lots (spec 4.0): no database, no clock
 * (`today` is always passed in).
 */

import { describe, expect, it } from 'bun:test';

import type { InitialLotInput, StockLotGap } from '@/features/product-expiry/types';
import {
  computeBlockingCause,
  computeDeclarableAmount,
  validateInitialLots,
} from '@/features/product-expiry/utils/validate-initial-lots';

const TODAY = '2026-11-30';
const YESTERDAY = '2026-11-29';
const TOMORROW = '2026-12-01';

function gap(overrides: Partial<StockLotGap> = {}): StockLotGap {
  return {
    productId: 'p1',
    variantId: 'v1',
    branchId: 'b1',
    branchName: 'Principal',
    stock: 10,
    lots: 0,
    ...overrides,
  };
}

function lot(overrides: Partial<InitialLotInput> = {}): InitialLotInput {
  return { variantId: 'v1', branchId: 'b1', quantity: 10, expiryDate: TOMORROW, ...overrides };
}

describe('computeDeclarableAmount', () => {
  it('is the stock when there are no lots', () => {
    expect(computeDeclarableAmount({ stock: 10, lots: 0 })).toBe(10);
  });

  it('subtracts the lots that already exist (D-2)', () => {
    expect(computeDeclarableAmount({ stock: 10, lots: 4 })).toBe(6);
  });

  it('is 0 when the stock is zero or negative', () => {
    expect(computeDeclarableAmount({ stock: 0, lots: 0 })).toBe(0);
    expect(computeDeclarableAmount({ stock: -3, lots: 0 })).toBe(0);
  });

  it('is 0 when the lots exceed the stock', () => {
    expect(computeDeclarableAmount({ stock: 5, lots: 8 })).toBe(0);
  });

  it('is 0 when stock and lots already match', () => {
    expect(computeDeclarableAmount({ stock: 5, lots: 5 })).toBe(0);
  });
});

describe('computeBlockingCause', () => {
  const open = { isOpen: true };
  const live = { deletedAt: null, trackInventory: true };

  it('is null for a gap that can be declared', () => {
    expect(computeBlockingCause({ stock: 10, lots: 0 }, live, open)).toBeNull();
    expect(computeBlockingCause({ stock: 10, lots: 4 }, live, open)).toBeNull();
  });

  it('STOCK_NOT_POSITIVE for stock 0 or negative', () => {
    expect(computeBlockingCause({ stock: 0, lots: 0 }, live, open)).toBe('STOCK_NOT_POSITIVE');
    expect(computeBlockingCause({ stock: -2, lots: 0 }, live, open)).toBe('STOCK_NOT_POSITIVE');
  });

  it('LOTS_EXCEED_STOCK when the lots hold more units than the stock', () => {
    expect(computeBlockingCause({ stock: 5, lots: 8 }, live, open)).toBe('LOTS_EXCEED_STOCK');
  });

  it('BRANCH_CLOSED when the branch is closed', () => {
    expect(computeBlockingCause({ stock: 10, lots: 0 }, live, { isOpen: false })).toBe('BRANCH_CLOSED');
  });

  it('VARIANT_ARCHIVED when the variant has a deletion date', () => {
    expect(
      computeBlockingCause({ stock: 10, lots: 0 }, { deletedAt: new Date('2026-01-01'), trackInventory: true }, open),
    ).toBe('VARIANT_ARCHIVED');
  });

  it('INVENTORY_NOT_TRACKED for a variant without stock control that still has units', () => {
    expect(computeBlockingCause({ stock: 10, lots: 0 }, { deletedAt: null, trackInventory: false }, open)).toBe(
      'INVENTORY_NOT_TRACKED',
    );
  });

  it('priority: archived, then closed branch, then no stock control, then stock, then lots', () => {
    const everythingWrong = { stock: -1, lots: 5 };
    const archived = { deletedAt: new Date(), trackInventory: false };
    const notTracked = { deletedAt: null, trackInventory: false };
    expect(computeBlockingCause(everythingWrong, archived, { isOpen: false })).toBe('VARIANT_ARCHIVED');
    expect(computeBlockingCause(everythingWrong, notTracked, { isOpen: false })).toBe('BRANCH_CLOSED');
    expect(computeBlockingCause(everythingWrong, notTracked, open)).toBe('INVENTORY_NOT_TRACKED');
    expect(computeBlockingCause({ stock: -1, lots: 5 }, live, open)).toBe('STOCK_NOT_POSITIVE');
    expect(computeBlockingCause({ stock: 3, lots: 5 }, live, open)).toBe('LOTS_EXCEED_STOCK');
    expect(computeBlockingCause({ stock: 0, lots: 0 }, live, open)).toBe('STOCK_NOT_POSITIVE');
  });
});

describe('validateInitialLots', () => {
  describe('happy path', () => {
    it('accepts one lot that covers the whole gap', () => {
      expect(validateInitialLots([gap()], [lot()], TODAY)).toEqual({ ok: true });
    });

    it('accepts a gap split into several lots with different dates', () => {
      const lots = [lot({ quantity: 4, expiryDate: TOMORROW }), lot({ quantity: 6, expiryDate: '2027-01-15' })];
      expect(validateInitialLots([gap()], lots, TODAY)).toEqual({ ok: true });
    });

    it('accepts several lots with the same date in the same combination (they are added up)', () => {
      const lots = [lot({ quantity: 5 }), lot({ quantity: 5 })];
      expect(validateInitialLots([gap()], lots, TODAY)).toEqual({ ok: true });
    });

    it('accepts several gaps, each with its own lots', () => {
      const gaps = [gap({ stock: 5 }), gap({ variantId: 'v2', stock: 10 }), gap({ branchId: 'b2', stock: 3 })];
      const lots = [
        lot({ quantity: 5 }),
        lot({ variantId: 'v2', quantity: 10 }),
        lot({ branchId: 'b2', quantity: 3 }),
      ];
      expect(validateInitialLots(gaps, lots, TODAY)).toEqual({ ok: true });
    });

    it('accepts a batch code, null or none', () => {
      expect(validateInitialLots([gap()], [lot({ batchCode: 'LOT-1' })], TODAY)).toEqual({ ok: true });
      expect(validateInitialLots([gap()], [lot({ batchCode: null })], TODAY)).toEqual({ ok: true });
    });

    it('does not change its inputs', () => {
      const gaps = [gap()];
      const lots = [lot()];
      const before = JSON.stringify({ gaps, lots });
      validateInitialLots(gaps, lots, TODAY);
      expect(JSON.stringify({ gaps, lots })).toBe(before);
    });
  });

  describe('sum', () => {
    it('SUM_MISMATCH with expected and received when the lots add up to less', () => {
      expect(validateInitialLots([gap()], [lot({ quantity: 7 })], TODAY)).toEqual({
        ok: false,
        error: { code: 'SUM_MISMATCH', variantId: 'v1', branchId: 'b1', expected: 10, received: 7 },
      });
    });

    it('SUM_MISMATCH when the lots exceed the stock', () => {
      expect(validateInitialLots([gap()], [lot({ quantity: 6 }), lot({ quantity: 6 })], TODAY)).toEqual({
        ok: false,
        error: { code: 'SUM_MISMATCH', variantId: 'v1', branchId: 'b1', expected: 10, received: 12 },
      });
    });

    it('names the combination whose sum is wrong, not the first one', () => {
      const gaps = [gap({ stock: 5 }), gap({ variantId: 'v2', stock: 10 })];
      const lots = [lot({ quantity: 5 }), lot({ variantId: 'v2', quantity: 9 })];
      expect(validateInitialLots(gaps, lots, TODAY)).toEqual({
        ok: false,
        error: { code: 'SUM_MISMATCH', variantId: 'v2', branchId: 'b1', expected: 10, received: 9 },
      });
    });

    it('D-2: a combination with existing lots asks for stock minus those lots', () => {
      const withExisting = gap({ stock: 10, lots: 4 });
      expect(validateInitialLots([withExisting], [lot({ quantity: 6 })], TODAY)).toEqual({ ok: true });
      expect(validateInitialLots([withExisting], [lot({ quantity: 10 })], TODAY)).toEqual({
        ok: false,
        error: { code: 'SUM_MISMATCH', variantId: 'v1', branchId: 'b1', expected: 6, received: 10 },
      });
    });
  });

  describe('missing, unexpected and empty', () => {
    it('NO_GAPS when there is nothing to declare', () => {
      expect(validateInitialLots([], [lot()], TODAY)).toEqual({ ok: false, error: { code: 'NO_GAPS' } });
      expect(validateInitialLots([], [], TODAY)).toEqual({ ok: false, error: { code: 'NO_GAPS' } });
    });

    it('MISSING_LOTS for a gap with no lot at all', () => {
      expect(validateInitialLots([gap()], [], TODAY)).toEqual({
        ok: false,
        error: { code: 'MISSING_LOTS', variantId: 'v1', branchId: 'b1' },
      });
    });

    it('MISSING_LOTS names the gap left without lots when another one is covered', () => {
      const gaps = [gap({ stock: 5 }), gap({ variantId: 'v2', stock: 10 })];
      expect(validateInitialLots(gaps, [lot({ quantity: 5 })], TODAY)).toEqual({
        ok: false,
        error: { code: 'MISSING_LOTS', variantId: 'v2', branchId: 'b1' },
      });
    });

    it('UNEXPECTED_LOT for a lot in a combination with no gap (other variant)', () => {
      expect(validateInitialLots([gap()], [lot(), lot({ variantId: 'v-other', quantity: 1 })], TODAY)).toEqual({
        ok: false,
        error: { code: 'UNEXPECTED_LOT', variantId: 'v-other', branchId: 'b1' },
      });
    });

    it('UNEXPECTED_LOT for a lot in a combination with no gap (same variant, other branch)', () => {
      expect(validateInitialLots([gap()], [lot(), lot({ branchId: 'b-other', quantity: 1 })], TODAY)).toEqual({
        ok: false,
        error: { code: 'UNEXPECTED_LOT', variantId: 'v1', branchId: 'b-other' },
      });
    });
  });

  describe('gaps that cannot be declared', () => {
    it('GAP_NOT_DECLARABLE when the stock is zero', () => {
      expect(validateInitialLots([gap({ stock: 0 })], [lot({ quantity: 1 })], TODAY)).toEqual({
        ok: false,
        error: { code: 'GAP_NOT_DECLARABLE', variantId: 'v1', branchId: 'b1' },
      });
    });

    it('GAP_NOT_DECLARABLE when the stock is negative', () => {
      expect(validateInitialLots([gap({ stock: -4 })], [lot({ quantity: 1 })], TODAY)).toEqual({
        ok: false,
        error: { code: 'GAP_NOT_DECLARABLE', variantId: 'v1', branchId: 'b1' },
      });
    });

    it('GAP_NOT_DECLARABLE when the existing lots exceed the stock', () => {
      expect(validateInitialLots([gap({ stock: 5, lots: 8 })], [lot({ quantity: 5 })], TODAY)).toEqual({
        ok: false,
        error: { code: 'GAP_NOT_DECLARABLE', variantId: 'v1', branchId: 'b1' },
      });
    });

    it('is reported before any problem in the lots, even with no lots', () => {
      expect(validateInitialLots([gap({ stock: 0 })], [], TODAY)).toEqual({
        ok: false,
        error: { code: 'GAP_NOT_DECLARABLE', variantId: 'v1', branchId: 'b1' },
      });
    });
  });

  describe('quantity', () => {
    const where = { variantId: 'v1', branchId: 'b1' };

    it.each([
      ['zero', 0],
      ['negative', -1],
      ['decimal', 1.5],
      ['NaN', Number.NaN],
      ['Infinity', Number.POSITIVE_INFINITY],
    ])('INVALID_QUANTITY for %s', (_label, quantity) => {
      expect(validateInitialLots([gap()], [lot({ quantity })], TODAY)).toEqual({
        ok: false,
        error: { code: 'INVALID_QUANTITY', ...where },
      });
    });

    it('INVALID_QUANTITY wins over the sum when one of several lots is invalid', () => {
      const lots = [lot({ quantity: 10 }), lot({ quantity: 0 })];
      expect(validateInitialLots([gap()], lots, TODAY)).toEqual({
        ok: false,
        error: { code: 'INVALID_QUANTITY', ...where },
      });
    });

    it('accepts 1 as the smallest lot', () => {
      expect(validateInitialLots([gap({ stock: 1 })], [lot({ quantity: 1 })], TODAY)).toEqual({ ok: true });
    });
  });

  describe('date', () => {
    const where = { variantId: 'v1', branchId: 'b1' };

    it('accepts today (the same day is valid)', () => {
      expect(validateInitialLots([gap()], [lot({ expiryDate: TODAY })], TODAY)).toEqual({ ok: true });
    });

    it('DATE_IN_PAST for yesterday', () => {
      expect(validateInitialLots([gap()], [lot({ expiryDate: YESTERDAY })], TODAY)).toEqual({
        ok: false,
        error: { code: 'DATE_IN_PAST', ...where },
      });
    });

    it('moves with the `today` it is given (no hidden clock)', () => {
      expect(validateInitialLots([gap()], [lot({ expiryDate: '2026-12-01' })], '2026-12-02').ok).toBe(false);
      expect(validateInitialLots([gap()], [lot({ expiryDate: '2026-12-01' })], '2026-12-01').ok).toBe(true);
    });

    it('compares across months and years', () => {
      expect(validateInitialLots([gap()], [lot({ expiryDate: '2026-10-31' })], '2026-11-01').ok).toBe(false);
      expect(validateInitialLots([gap()], [lot({ expiryDate: '2025-12-31' })], '2026-01-01').ok).toBe(false);
      expect(validateInitialLots([gap()], [lot({ expiryDate: '2027-01-01' })], '2026-12-31').ok).toBe(true);
    });

    it.each([
      ['2026-02-30', 'day 30 of February'],
      ['2027-02-29', '29 February of a non-leap year'],
      ['2026-13-01', 'month 13'],
      ['2026-00-10', 'month 0'],
      ['2026-04-31', '31 April'],
      ['2026-11-00', 'day 0'],
      ['2026-1-5', 'no zero padding'],
      ['30/11/2026', 'other format'],
      ['', 'empty'],
      ['not-a-date', 'text'],
      ['2026-12-01T00:00:00.000Z', 'with time'],
    ])('INVALID_DATE for %s (%s)', (expiryDate) => {
      expect(validateInitialLots([gap()], [lot({ expiryDate })], TODAY)).toEqual({
        ok: false,
        error: { code: 'INVALID_DATE', ...where },
      });
    });

    it('accepts 29 February of a leap year', () => {
      expect(validateInitialLots([gap()], [lot({ expiryDate: '2028-02-29' })], TODAY)).toEqual({ ok: true });
    });

    it('an invalid date is reported as invalid, not as past', () => {
      const result = validateInitialLots([gap()], [lot({ expiryDate: '2026-02-30' })], '2026-12-31');
      expect(result).toEqual({ ok: false, error: { code: 'INVALID_DATE', ...where } });
    });
  });

  describe('check order', () => {
    it('UNEXPECTED_LOT comes before a quantity or date problem on the same lot', () => {
      const stray = lot({ variantId: 'v-other', quantity: 0, expiryDate: YESTERDAY });
      expect(validateInitialLots([gap()], [lot(), stray], TODAY)).toEqual({
        ok: false,
        error: { code: 'UNEXPECTED_LOT', variantId: 'v-other', branchId: 'b1' },
      });
    });

    it('quantity comes before date on the same lot', () => {
      expect(validateInitialLots([gap()], [lot({ quantity: 0, expiryDate: YESTERDAY })], TODAY)).toEqual({
        ok: false,
        error: { code: 'INVALID_QUANTITY', variantId: 'v1', branchId: 'b1' },
      });
    });
  });
});

describe('validateInitialLots: TOO_MANY_LOTS (max per variant x branch)', () => {
  const where = { variantId: 'v1', branchId: 'b1' };
  const manyLots = (count: number) => Array.from({ length: count }, () => lot({ quantity: 1 }));

  it('exactly 50 lots for one combination is ok', () => {
    expect(validateInitialLots([gap({ stock: 50 })], manyLots(50), TODAY)).toEqual({ ok: true });
  });

  it('51 lots is TOO_MANY_LOTS with max 50, even when they add up', () => {
    expect(validateInitialLots([gap({ stock: 51 })], manyLots(51), TODAY)).toEqual({
      ok: false,
      error: { code: 'TOO_MANY_LOTS', ...where, max: 50 },
    });
  });

  it('is checked before the sum (51 lots that do not add up report TOO_MANY_LOTS, not SUM_MISMATCH)', () => {
    const result = validateInitialLots([gap({ stock: 10 })], manyLots(51), TODAY);
    expect(result).toEqual({ ok: false, error: { code: 'TOO_MANY_LOTS', ...where, max: 50 } });
  });

  it('is checked after the per-lot rules (a past date in one of 51 lots reports DATE_IN_PAST)', () => {
    const lots = [...manyLots(50), lot({ quantity: 1, expiryDate: YESTERDAY })];
    expect(validateInitialLots([gap({ stock: 51 })], lots, TODAY)).toEqual({
      ok: false,
      error: { code: 'DATE_IN_PAST', ...where },
    });
  });

  it('the limit is per combination: 50 lots in each of two combinations is ok', () => {
    const gaps = [gap({ stock: 50 }), gap({ variantId: 'v2', stock: 50 })];
    const lots = [...manyLots(50), ...Array.from({ length: 50 }, () => lot({ variantId: 'v2', quantity: 1 }))];
    expect(validateInitialLots(gaps, lots, TODAY)).toEqual({ ok: true });
  });
});
