/**
 * buildShiftAdjustmentRows — the rows of the later adjustments of a CLOSED
 * shift (spec §4.9, §4.7; stage 8a). Pure: no database.
 *
 * - Method change: −old method, +new method (the same amount).
 * - Voided payment: −its method.
 * - Voided movement: always CASH; an expense raises the expected (+), an income
 *   lowers it (−).
 * - Mercado Pago refund or chargeback (stage 8b, spec §4.11): one row, −refund on
 *   the payment's own method.
 */

import { describe, expect, it } from 'bun:test';

import {
  buildMovementVoidRows,
  buildMpReversalRows,
  buildPaymentMethodChangeRows,
  buildPaymentVoidRows,
} from '@/features/cash-registers/utils/build-shift-adjustment-rows';

describe('buildPaymentMethodChangeRows', () => {
  it('writes −amount on the old method and +amount on the new one, in that order', () => {
    expect(buildPaymentMethodChangeRows({ method: 'CASH', amount: 1000 }, { method: 'CARD' })).toEqual([
      { method: 'CASH', customKey: null, methodLabel: null, amount: -1000 },
      { method: 'CARD', customKey: null, methodLabel: null, amount: 1000 },
    ]);
  });

  it('the two rows cancel out: the expected total of the shift does not change, only its split by method', () => {
    const rows = buildPaymentMethodChangeRows({ method: 'TRANSFER', amount: 1234.56 }, { method: 'CASH' });

    expect(rows.reduce((sum, row) => sum + row.amount, 0)).toBe(0);
  });

  it('keeps the key and label of a custom "Otro" method on its side only', () => {
    const rows = buildPaymentMethodChangeRows(
      { method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: 500 },
      { method: 'CASH' },
    );

    expect(rows[0]).toEqual({ method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: -500 });
    expect(rows[1]).toEqual({ method: 'CASH', customKey: null, methodLabel: null, amount: 500 });
  });

  it('changing between two custom "Otro" methods keeps each key', () => {
    const rows = buildPaymentMethodChangeRows(
      { method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: 200 },
      { method: 'OTHER', customKey: 'cheque', methodLabel: 'Cheque' },
    );

    expect(rows.map((row) => [row.customKey, row.methodLabel, row.amount])).toEqual([
      ['vale', 'Vale', -200],
      ['cheque', 'Cheque', 200],
    ]);
  });

  it('drops a customKey (and its label) that does not belong to an OTHER method', () => {
    const rows = buildPaymentMethodChangeRows({ method: 'CARD', customKey: 'stale', methodLabel: 'Stale', amount: 100 }, { method: 'CASH', customKey: 'stale2', methodLabel: 'x' });

    expect(rows.every((row) => row.customKey === null && row.methodLabel === null)).toBe(true);
  });

  it('an OTHER method without a label keeps a null label', () => {
    const [row] = buildPaymentMethodChangeRows({ method: 'OTHER', customKey: 'vale', amount: 50 }, { method: 'CASH' });

    expect(row).toEqual({ method: 'OTHER', customKey: 'vale', methodLabel: null, amount: -50 });
  });

  it('rounds floating point noise to cents (0.1 + 0.2 is 0.30000000000000004)', () => {
    const rows = buildPaymentMethodChangeRows({ method: 'CASH', amount: 0.1 + 0.2 }, { method: 'CARD' });

    expect(rows.map((row) => row.amount)).toEqual([-0.3, 0.3]);
  });
});

describe('buildPaymentVoidRows', () => {
  it('one row: −amount of the voided payment method', () => {
    expect(buildPaymentVoidRows({ method: 'CASH', amount: 200 })).toEqual([{ method: 'CASH', customKey: null, methodLabel: null, amount: -200 }]);
  });

  it('keeps the custom key and label of an "Otro" payment', () => {
    expect(buildPaymentVoidRows({ method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: 75 })).toEqual([
      { method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: -75 },
    ]);
  });
});

describe('buildMovementVoidRows', () => {
  it('voiding an expense puts the money back: +amount in cash', () => {
    expect(buildMovementVoidRows({ type: 'EXPENSE', amount: 30 })).toEqual([{ method: 'CASH', customKey: null, methodLabel: null, amount: 30 }]);
  });

  it('voiding an income takes it out: −amount in cash', () => {
    expect(buildMovementVoidRows({ type: 'INCOME', amount: 100 })).toEqual([{ method: 'CASH', customKey: null, methodLabel: null, amount: -100 }]);
  });

  it('is always cash, never another method', () => {
    for (const type of ['EXPENSE', 'INCOME'] as const) {
      expect(buildMovementVoidRows({ type, amount: 1 }).every((row) => row.method === 'CASH')).toBe(true);
    }
  });
});

describe('buildMpReversalRows', () => {
  it('one row: −refunded amount on the payment method (Mercado Pago)', () => {
    expect(buildMpReversalRows({ method: 'MERCADOPAGO' }, 300)).toEqual([{ method: 'MERCADOPAGO', customKey: null, methodLabel: null, amount: -300 }]);
  });

  it('always exactly one row, never positive for a positive refund', () => {
    const rows = buildMpReversalRows({ method: 'MERCADOPAGO' }, 0.01);

    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(-0.01);
  });

  it('a partial refund writes the refunded part, not the payment amount', () => {
    expect(buildMpReversalRows({ method: 'MERCADOPAGO' }, 40)[0].amount).toBe(-40);
  });

  it('rounds floating point noise to cents (0.1 + 0.2 is 0.30000000000000004)', () => {
    expect(buildMpReversalRows({ method: 'MERCADOPAGO' }, 0.1 + 0.2)[0].amount).toBe(-0.3);
  });

  it('keeps the custom key and label of an "Otro" payment', () => {
    expect(buildMpReversalRows({ method: 'OTHER', customKey: 'vale', methodLabel: 'Vale' }, 75)).toEqual([
      { method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: -75 },
    ]);
  });

  it('drops a customKey (and its label) that does not belong to an OTHER method', () => {
    const [row] = buildMpReversalRows({ method: 'MERCADOPAGO', customKey: 'stale', methodLabel: 'Stale' }, 10);

    expect(row.customKey).toBeNull();
    expect(row.methodLabel).toBeNull();
  });
});
