/**
 * computeExplainedDifference — the three numbers of a closed shift
 * (cash registers stage 13; requirements §7, P7; spec §4.6, §6.3)
 *
 * Pure function, no mocks:
 * - difference at the close = counted − expected, as the close froze them;
 * - later adjustments = Σ of the CASH rows only (a Mercado Pago reversal or
 *   any other method is informational: it never touched the drawer);
 * - explained difference = counted − (expected + adjustments), with the
 *   latest correction's count instead of the close's when there is one;
 * - no count (closed without one, or not closed) → both differences null.
 */

import { describe, expect, it } from 'bun:test';

import type { ExplainedDifferenceInput } from '@/features/cash-registers/types/cash-registers.types';
import { computeExplainedDifference } from '@/features/cash-registers/utils/compute-explained-difference';

function input(overrides: Partial<ExplainedDifferenceInput> = {}): ExplainedDifferenceInput {
  return {
    closingExpectedCash: 15000,
    closingCountedCash: 15000,
    correctedCountedCash: null,
    adjustments: [],
    ...overrides,
  };
}

describe('computeExplainedDifference: without adjustments or corrections', () => {
  it('an exact close: every number is 0 and the count in force is the close\'s', () => {
    expect(computeExplainedDifference(input())).toEqual({
      closingDifference: 0,
      adjustmentsTotal: 0,
      explainedDifference: 0,
      effectiveCountedCash: 15000,
    });
  });

  it('a short close: the explained difference equals the difference at the close', () => {
    const result = computeExplainedDifference(input({ closingCountedCash: 14800 }));
    expect(result.closingDifference).toBe(-200);
    expect(result.explainedDifference).toBe(-200);
  });
});

describe('computeExplainedDifference: cash adjustments', () => {
  it('P7: $20.000 too many at the close, a $20.000 late offline cash sale explains it (explained 0, original +20.000 kept)', () => {
    const result = computeExplainedDifference(
      input({ closingExpectedCash: 10000, closingCountedCash: 30000, adjustments: [{ method: 'CASH', amount: 20000 }] }),
    );
    expect(result).toEqual({ closingDifference: 20000, adjustmentsTotal: 20000, explainedDifference: 0, effectiveCountedCash: 30000 });
  });

  it('a negative cash adjustment (a voided cash payment) makes the drawer owe less', () => {
    // Expected 15.000, counted 14.000 (−1.000); a $1.000 cash payment was voided afterwards (−1.000)
    const result = computeExplainedDifference(input({ closingCountedCash: 14000, adjustments: [{ method: 'CASH', amount: -1000 }] }));
    expect(result.closingDifference).toBe(-1000);
    expect(result.adjustmentsTotal).toBe(-1000);
    expect(result.explainedDifference).toBe(0);
  });

  it('a payment-method change shows as a pair: −cash and +card; only the cash half counts', () => {
    const result = computeExplainedDifference(
      input({
        closingCountedCash: 14000,
        adjustments: [
          { method: 'CASH', amount: -1000 },
          { method: 'CARD', amount: 1000 },
        ],
      }),
    );
    expect(result.adjustmentsTotal).toBe(-1000);
    expect(result.explainedDifference).toBe(0);
  });

  it('sums several cash adjustments and rounds to cents (no float noise)', () => {
    const result = computeExplainedDifference(
      input({
        closingExpectedCash: 100.1,
        closingCountedCash: 100.3,
        adjustments: [
          { method: 'CASH', amount: 0.1 },
          { method: 'CASH', amount: 0.2 },
        ],
      }),
    );
    expect(result.adjustmentsTotal).toBe(0.3);
    expect(result.closingDifference).toBe(0.2);
    expect(result.explainedDifference).toBe(-0.1);
  });
});

describe('computeExplainedDifference: Mercado Pago and other methods do not count', () => {
  it('an MP reversal is informational: adjustments 0 and the explained difference stays the close\'s', () => {
    const result = computeExplainedDifference(
      input({ closingCountedCash: 14500, adjustments: [{ method: 'MERCADOPAGO', amount: -3000 }] }),
    );
    expect(result).toEqual({ closingDifference: -500, adjustmentsTotal: 0, explainedDifference: -500, effectiveCountedCash: 14500 });
  });

  it('mixed: only the CASH rows add up (MP, card and transfer are ignored)', () => {
    const result = computeExplainedDifference(
      input({
        closingCountedCash: 15500,
        adjustments: [
          { method: 'MERCADOPAGO', amount: -3000 },
          { method: 'CASH', amount: 500 },
          { method: 'CARD', amount: 700 },
          { method: 'TRANSFER', amount: -200 },
        ],
      }),
    );
    expect(result.adjustmentsTotal).toBe(500);
    expect(result.explainedDifference).toBe(0);
  });
});

describe('computeExplainedDifference: with a count correction', () => {
  it('the corrected count replaces the close\'s in the explained difference, never in the difference at the close', () => {
    // Counted 14.000 (−1.000) but a bundle was miscounted: really 15.000
    const result = computeExplainedDifference(input({ closingCountedCash: 14000, correctedCountedCash: 15000 }));
    expect(result).toEqual({ closingDifference: -1000, adjustmentsTotal: 0, explainedDifference: 0, effectiveCountedCash: 15000 });
  });

  it('correction and cash adjustments together', () => {
    const result = computeExplainedDifference(
      input({
        closingExpectedCash: 10000,
        closingCountedCash: 9000,
        correctedCountedCash: 12500,
        adjustments: [
          { method: 'CASH', amount: 2000 },
          { method: 'MERCADOPAGO', amount: -800 },
        ],
      }),
    );
    // 12.500 − (10.000 + 2.000) = +500; the close's −1.000 stays visible
    expect(result).toEqual({ closingDifference: -1000, adjustmentsTotal: 2000, explainedDifference: 500, effectiveCountedCash: 12500 });
  });

  it('a correction to 0 is a real count (not "no correction")', () => {
    const result = computeExplainedDifference(input({ closingCountedCash: 500, correctedCountedCash: 0 }));
    expect(result.effectiveCountedCash).toBe(0);
    expect(result.explainedDifference).toBe(-15000);
  });

  it('closed without a count and corrected later: no difference at the close, but an explained one', () => {
    const result = computeExplainedDifference(input({ closingCountedCash: null, correctedCountedCash: 14900 }));
    expect(result.closingDifference).toBeNull();
    expect(result.explainedDifference).toBe(-100);
    expect(result.effectiveCountedCash).toBe(14900);
  });
});

describe('computeExplainedDifference: without a count', () => {
  it('closed without a count and never corrected: both differences null, the adjustments still add up', () => {
    const result = computeExplainedDifference(
      input({ closingCountedCash: null, adjustments: [{ method: 'CASH', amount: 300 }] }),
    );
    expect(result).toEqual({ closingDifference: null, adjustmentsTotal: 300, explainedDifference: null, effectiveCountedCash: null });
  });

  it('a shift not closed (no expected): both differences null', () => {
    const result = computeExplainedDifference(input({ closingExpectedCash: null, closingCountedCash: null }));
    expect(result.closingDifference).toBeNull();
    expect(result.explainedDifference).toBeNull();
  });
});
