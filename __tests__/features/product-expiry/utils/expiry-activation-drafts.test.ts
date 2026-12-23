/**
 * expiry-activation-drafts
 *
 * Pure state of the initial-lots wizard: one card per variant x branch, the code that follows the date,
 * keeping what was typed when the stock changed under the person, and what is sent to the server.
 */

import { describe, expect, it } from 'bun:test';

import type { ExpiryActivationDrafts, ExpiryActivationLotDraft, StockLotGapRow } from '@/features/product-expiry/types';
import {
  activationGapKey,
  buildActivationDrafts,
  createLotDraft,
  draftsHaveData,
  draftsToInitialLots,
  nextLotDraftId,
  sumLotQuantities,
  withLotCode,
  withLotDate,
} from '@/features/product-expiry/utils/expiry-activation-drafts';

function gap(overrides: Partial<StockLotGapRow> = {}): StockLotGapRow {
  return {
    productId: 'p1',
    variantId: 'v1',
    branchId: 'b1',
    branchName: 'Centro',
    stock: 10,
    lots: 0,
    variantLabel: 'Entera',
    ...overrides,
  } as StockLotGapRow;
}

function draft(overrides: Partial<ExpiryActivationLotDraft> = {}): ExpiryActivationLotDraft {
  return { id: 'd1', quantity: 10, expiryDate: '', batchCode: '', codeIsAuto: true, ...overrides };
}

function counter() {
  let n = 0;
  return () => `id-${++n}`;
}

describe('activationGapKey', () => {
  it('is different for a different variant or branch, and equal for the same pair', () => {
    expect(activationGapKey(gap())).toBe(activationGapKey(gap({ branchName: 'otro nombre' })));
    expect(activationGapKey(gap())).not.toBe(activationGapKey(gap({ variantId: 'v2' })));
    expect(activationGapKey(gap())).not.toBe(activationGapKey(gap({ branchId: 'b2' })));
  });
});

describe('nextLotDraftId / createLotDraft', () => {
  it('ids are unique', () => {
    expect(nextLotDraftId()).not.toBe(nextLotDraftId());
  });

  it('a new lot has no date and an automatic (empty) code', () => {
    expect(createLotDraft('x', 4)).toEqual({ id: 'x', quantity: 4, expiryDate: '', batchCode: '', codeIsAuto: true });
    expect(createLotDraft('y', null).quantity).toBeNull();
  });
});

describe('withLotDate', () => {
  it('the automatic code follows the date', () => {
    const lot = withLotDate(draft(), '2026-12-31');
    expect(lot.expiryDate).toBe('2026-12-31');
    expect(lot.batchCode).toBe('LOT-2026-12-31');
    expect(lot.codeIsAuto).toBe(true);
    expect(withLotDate(lot, '2027-01-02').batchCode).toBe('LOT-2027-01-02');
  });

  it('clearing the date clears the automatic code', () => {
    expect(withLotDate(withLotDate(draft(), '2026-12-31'), '').batchCode).toBe('');
  });

  it('a code typed by hand is not touched by a new date', () => {
    const typed = withLotCode(draft(), 'MI-LOTE');
    expect(withLotDate(typed, '2026-12-31').batchCode).toBe('MI-LOTE');
  });

  it('does not mutate the lot it receives', () => {
    const original = draft();
    withLotDate(original, '2026-12-31');
    expect(original.expiryDate).toBe('');
  });
});

describe('withLotCode', () => {
  it('a different code turns the automatic one off', () => {
    const lot = withLotCode(withLotDate(draft(), '2026-12-31'), 'ABC');
    expect(lot.batchCode).toBe('ABC');
    expect(lot.codeIsAuto).toBe(false);
  });

  it('typing nothing hands the code back to the date', () => {
    expect(withLotCode(withLotCode(draft(), 'ABC'), '').codeIsAuto).toBe(true);
  });

  it('typing exactly the automatic code keeps it automatic', () => {
    const dated = withLotDate(draft(), '2026-12-31');
    expect(withLotCode(dated, 'LOT-2026-12-31').codeIsAuto).toBe(true);
  });
});

describe('sumLotQuantities', () => {
  it('adds the quantities and counts an empty one as 0', () => {
    expect(sumLotQuantities([draft({ quantity: 3 }), draft({ quantity: null }), draft({ quantity: 4 })])).toBe(7);
    expect(sumLotQuantities([])).toBe(0);
  });
});

describe('buildActivationDrafts', () => {
  it('without previous: one lot per gap with everything that is missing', () => {
    const gaps = [gap({ stock: 10, lots: 0 }), gap({ variantId: 'v2', stock: 10, lots: 4 })];
    const drafts = buildActivationDrafts(gaps, null, counter());
    expect(Object.keys(drafts)).toHaveLength(2);
    expect(drafts[activationGapKey(gaps[0])]).toEqual([
      { id: 'id-1', quantity: 10, expiryDate: '', batchCode: '', codeIsAuto: true },
    ]);
    expect(drafts[activationGapKey(gaps[1])][0].quantity).toBe(6);
  });

  it('with previous, same sums: keeps the lots exactly as they were', () => {
    const g = gap();
    const previous: ExpiryActivationDrafts = {
      [activationGapKey(g)]: [
        draft({ id: 'a', quantity: 6, expiryDate: '2026-12-10', batchCode: 'LOT-2026-12-10' }),
        draft({ id: 'b', quantity: 4, expiryDate: '2026-12-20', batchCode: 'X', codeIsAuto: false }),
      ],
    };
    const drafts = buildActivationDrafts([g], previous, counter());
    expect(drafts[activationGapKey(g)]).toEqual(previous[activationGapKey(g)]);
  });

  it('with previous, the sum changed: one lot with the new amount that keeps the first date and code', () => {
    const g = gap({ stock: 12 });
    const previous: ExpiryActivationDrafts = {
      [activationGapKey(g)]: [
        draft({ id: 'a', quantity: 6, expiryDate: '2026-12-10', batchCode: 'LOT-2026-12-10' }),
        draft({ id: 'b', quantity: 4, expiryDate: '2026-12-20' }),
      ],
    };
    const lots = buildActivationDrafts([g], previous, counter())[activationGapKey(g)];
    expect(lots).toHaveLength(1);
    expect(lots[0]).toEqual({ ...previous[activationGapKey(g)][0], quantity: 12 });
  });

  it('with previous, a new gap gets a fresh lot and one that disappeared is dropped', () => {
    const old = gap({ variantId: 'gone' });
    const added = gap({ variantId: 'new', stock: 5 });
    const previous: ExpiryActivationDrafts = { [activationGapKey(old)]: [draft({ expiryDate: '2026-12-10' })] };
    const drafts = buildActivationDrafts([added], previous, counter());
    expect(Object.keys(drafts)).toEqual([activationGapKey(added)]);
    expect(drafts[activationGapKey(added)]).toEqual([
      { id: 'id-1', quantity: 5, expiryDate: '', batchCode: '', codeIsAuto: true },
    ]);
  });

  it('with an empty previous list for a gap, builds a fresh lot', () => {
    const g = gap();
    const drafts = buildActivationDrafts([g], { [activationGapKey(g)]: [] }, counter());
    expect(drafts[activationGapKey(g)]).toHaveLength(1);
  });

  it('no gaps, no drafts', () => {
    expect(buildActivationDrafts([], null, counter())).toEqual({});
  });
});

describe('draftsToInitialLots', () => {
  it('flattens every card with its variant, branch, quantity, date and trimmed code', () => {
    const g1 = gap();
    const g2 = gap({ variantId: 'v2' });
    const drafts: ExpiryActivationDrafts = {
      [activationGapKey(g1)]: [
        draft({ quantity: 6, expiryDate: '2026-12-10', batchCode: ' LOT-A ' }),
        draft({ id: 'd2', quantity: 4, expiryDate: '2026-12-11', batchCode: '' }),
      ],
      [activationGapKey(g2)]: [draft({ quantity: 10, expiryDate: '2026-12-12', batchCode: '   ' })],
    };
    expect(draftsToInitialLots([g1, g2], drafts)).toEqual([
      { variantId: 'v1', branchId: 'b1', quantity: 6, expiryDate: '2026-12-10', batchCode: 'LOT-A' },
      { variantId: 'v1', branchId: 'b1', quantity: 4, expiryDate: '2026-12-11', batchCode: null },
      { variantId: 'v2', branchId: 'b1', quantity: 10, expiryDate: '2026-12-12', batchCode: null },
    ]);
  });

  it('an empty quantity goes as 0 (validateInitialLots rejects it)', () => {
    const g = gap();
    expect(draftsToInitialLots([g], { [activationGapKey(g)]: [draft({ quantity: null })] })[0].quantity).toBe(0);
  });

  it('a gap without drafts sends nothing', () => {
    expect(draftsToInitialLots([gap()], {})).toEqual([]);
  });
});

describe('draftsHaveData', () => {
  const g = gap({ stock: 10 });
  const key = activationGapKey(g);

  it('false for the initial state (one lot with everything, no date, automatic code)', () => {
    expect(draftsHaveData([g], { [key]: [draft({ quantity: 10 })] })).toBe(false);
  });

  it('true once a date is picked', () => {
    expect(draftsHaveData([g], { [key]: [draft({ expiryDate: '2026-12-10' })] })).toBe(true);
  });

  it('true once the code is typed by hand', () => {
    expect(draftsHaveData([g], { [key]: [draft({ batchCode: 'X', codeIsAuto: false })] })).toBe(true);
  });

  it('true when the quantity is not the one it started with', () => {
    expect(draftsHaveData([g], { [key]: [draft({ quantity: 7 })] })).toBe(true);
    expect(draftsHaveData([g], { [key]: [draft({ quantity: null })] })).toBe(true);
  });

  it('true with more than one lot, even if they are empty', () => {
    expect(draftsHaveData([g], { [key]: [draft({ id: 'a', quantity: 10 }), draft({ id: 'b', quantity: 10 })] })).toBe(true);
  });

  it('true if any of several cards has data', () => {
    const g2 = gap({ variantId: 'v2', stock: 5 });
    const drafts = {
      [key]: [draft({ quantity: 10 })],
      [activationGapKey(g2)]: [draft({ quantity: 5, expiryDate: '2026-12-10' })],
    };
    expect(draftsHaveData([g, g2], drafts)).toBe(true);
  });

  it('the expected quantity counts lots that already exist (stock 10, lots 4 -> 6 is the initial state)', () => {
    const g3 = gap({ stock: 10, lots: 4 });
    expect(draftsHaveData([g3], { [activationGapKey(g3)]: [draft({ quantity: 6 })] })).toBe(false);
  });
});
