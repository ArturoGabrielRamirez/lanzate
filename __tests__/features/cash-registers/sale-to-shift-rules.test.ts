/**
 * Pure pieces of stage 7 (sale and later payment with a shift):
 * - `sumPaymentsByMethod`: what a closed shift's LATE_OFFLINE_SALE adjustment writes;
 * - `posOrderSchema.cashShiftId`: kept, nullable, optional;
 * - `describeOfflineWarnings` for the two new warnings, and their texts in both languages.
 */

import { describe, expect, it } from 'bun:test';

import { sumPaymentsByMethod } from '@/features/cash-registers/utils/sum-payments-by-method';
import { posOrderSchema } from '@/features/sales/schemas/order-creation.schema';
import { describeOfflineWarnings } from '@/features/sales/utils/describe-offline-warnings';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

describe('sumPaymentsByMethod', () => {
  it('one row per method, in the order they appear', () => {
    expect(
      sumPaymentsByMethod([
        { method: 'CASH', amount: 400 },
        { method: 'CARD', amount: 600 },
      ]),
    ).toEqual([
      { method: 'CASH', customKey: null, methodLabel: null, amount: 400 },
      { method: 'CARD', customKey: null, methodLabel: null, amount: 600 },
    ]);
  });

  it('sums the rows of the same method and rounds to two decimals', () => {
    expect(
      sumPaymentsByMethod([
        { method: 'CASH', amount: 0.1 },
        { method: 'CASH', amount: 0.2 },
        { method: 'CASH', amount: 100.005 },
      ]),
    ).toEqual([{ method: 'CASH', customKey: null, methodLabel: null, amount: 100.31 }]);
  });

  it('custom "Otro" methods are kept apart by customKey, with their label; the key and label are dropped for other methods', () => {
    const rows = sumPaymentsByMethod([
      { method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: 100 },
      { method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: 50 },
      { method: 'OTHER', customKey: 'cheque', methodLabel: 'Cheque', amount: 70 },
      { method: 'OTHER', amount: 5 },
      { method: 'CARD', customKey: 'ignored', methodLabel: 'Ignored', amount: 10 },
    ]);

    expect(rows).toEqual([
      { method: 'OTHER', customKey: 'vale', methodLabel: 'Vale', amount: 150 },
      { method: 'OTHER', customKey: 'cheque', methodLabel: 'Cheque', amount: 70 },
      { method: 'OTHER', customKey: null, methodLabel: null, amount: 5 },
      { method: 'CARD', customKey: null, methodLabel: null, amount: 10 },
    ]);
  });

  it('no payments: no rows', () => {
    expect(sumPaymentsByMethod([])).toEqual([]);
  });
});

describe('posOrderSchema: cashShiftId', () => {
  const base = { storeId: 'store-1', branchId: 'branch-1', items: [{ variantId: 'v1', productId: 'p1', quantity: 1, price: 10 }] };

  it('survives stripUnknown as a string, as null, and absent stays absent', async () => {
    const withId = await posOrderSchema.validate({ ...base, cashShiftId: 'shift-1' }, { stripUnknown: true });
    const withNull = await posOrderSchema.validate({ ...base, cashShiftId: null }, { stripUnknown: true });
    const absent = await posOrderSchema.validate(base, { stripUnknown: true });

    expect(withId.cashShiftId).toBe('shift-1');
    expect(withNull.cashShiftId).toBeNull();
    expect('cashShiftId' in absent && absent.cashShiftId !== undefined).toBe(false);
  });
});

describe('the two new offline warnings', () => {
  it('describeOfflineWarnings maps them to their keys', () => {
    expect(describeOfflineWarnings([{ code: 'CASH_SHIFT_UNKNOWN' }, { code: 'CASH_SHIFT_MISSING' }])).toEqual([
      { key: 'cashShiftUnknown', values: {} },
      { key: 'cashShiftMissing', values: {} },
    ]);
  });

  it('both keys exist in es.json and en.json, next to their siblings', () => {
    for (const messages of [es, en]) {
      const warnings = (messages as unknown as { store: { sales: { offline: { warnings: Record<string, string> } } } }).store.sales.offline.warnings;
      expect(typeof warnings.cashShiftUnknown).toBe('string');
      expect(typeof warnings.cashShiftMissing).toBe('string');
      expect(warnings.cashShiftUnknown.length).toBeGreaterThan(10);
      expect(typeof warnings.methodNotEnabled).toBe('string');
    }
  });

  it('the error keys the shift resolver throws exist in es.json and en.json', async () => {
    const { CASH_REGISTERS_ERROR_MESSAGES } = await import('@/features/cash-registers/constants/messages');
    const keys = [
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED,
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH,
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_OTHER_BRANCH,
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED,
    ];
    for (const messages of [es, en]) {
      for (const key of keys) {
        const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages);
        expect({ key, isText: typeof value === 'string' && value.length > 0 }).toEqual({ key, isText: true });
      }
    }
  });
});
