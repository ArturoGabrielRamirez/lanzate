/**
 * computeShiftExpected — spec §4.0 "Esperado de efectivo"
 *
 * Pure arithmetic over `ShiftMoneyLines`. The exclusion of `CLOSING_WITHDRAWAL`
 * from `movementsExpense` ("sin el retiro de cierre") happens upstream, in the
 * Prisma query of `get-shift-money-lines.data.ts` (`category: { not:
 * 'CLOSING_WITHDRAWAL' }`) — this function just sums whatever it is given, so
 * that exclusion is not re-tested here (it needs the database; etapa 4's
 * `cash-shift-close.dbtest.ts` covers the close itself).
 */

import { describe, expect, it } from 'bun:test';

import type { ShiftMoneyLines } from '@/features/cash-registers/types/cash-registers.types';
import { computeShiftExpected } from '@/features/cash-registers/utils/compute-shift-expected';

function lines(overrides: Partial<ShiftMoneyLines> = {}): ShiftMoneyLines {
  return {
    openingCountedCash: 0,
    cashCollected: 0,
    cashRefundedFromDrawer: 0,
    movementsIncome: 0,
    movementsExpense: 0,
    otherMethodLines: [],
    ...overrides,
  };
}

describe('computeShiftExpected — cash (apertura + efectivo − reembolsos de caja ± movimientos)', () => {
  it('sums opening + cash collected − cash refunded from the drawer + income movements − expense movements', () => {
    const result = computeShiftExpected(
      lines({ openingCountedCash: 1000, cashCollected: 500, cashRefundedFromDrawer: 100, movementsIncome: 200, movementsExpense: 50 }),
    );

    expect(result.cash).toBe(1550); // 1000 + 500 - 100 + 200 - 50
  });

  it('with nothing but the opening count, cash expected equals it', () => {
    const result = computeShiftExpected(lines({ openingCountedCash: 300 }));

    expect(result.cash).toBe(300);
  });

  it('a cash refund can bring the expected below the opening count (it is the REFUNDER shift´s drawer, spec note)', () => {
    const result = computeShiftExpected(lines({ openingCountedCash: 100, cashRefundedFromDrawer: 150 }));

    expect(result.cash).toBe(-50);
  });

  it('rounds to two decimals (floating-point sums)', () => {
    const result = computeShiftExpected(lines({ openingCountedCash: 10.1, cashCollected: 20.2 }));

    expect(result.cash).toBe(30.3);
  });
});

describe('computeShiftExpected — other methods (collected − refunded, by method + customKey)', () => {
  it('computes expected per line, independent of cash, keeping method/customKey/methodLabel', () => {
    const result = computeShiftExpected(
      lines({
        openingCountedCash: 999, // cash is irrelevant to otherMethods
        otherMethodLines: [
          { method: 'CARD', customKey: null, methodLabel: null, mpVerified: false, collected: 500, refunded: 0 },
          { method: 'TRANSFER', customKey: 'alias-1', methodLabel: 'Alias Banco', mpVerified: false, collected: 300, refunded: 50 },
        ],
      }),
    );

    expect(result.otherMethods).toEqual([
      { method: 'CARD', customKey: null, methodLabel: null, mpVerified: false, expected: 500 },
      { method: 'TRANSFER', customKey: 'alias-1', methodLabel: 'Alias Banco', mpVerified: false, expected: 250 },
    ]);
  });

  it('keeps two lines of the same method apart when their customKey differs', () => {
    const result = computeShiftExpected(
      lines({
        otherMethodLines: [
          { method: 'TRANSFER', customKey: 'alias-a', methodLabel: 'Alias A', mpVerified: false, collected: 100, refunded: 0 },
          { method: 'TRANSFER', customKey: 'alias-b', methodLabel: 'Alias B', mpVerified: false, collected: 200, refunded: 0 },
        ],
      }),
    );

    expect(result.otherMethods).toHaveLength(2);
    expect(result.otherMethods.find((line) => line.customKey === 'alias-a')?.expected).toBe(100);
    expect(result.otherMethods.find((line) => line.customKey === 'alias-b')?.expected).toBe(200);
  });
});

describe('computeShiftExpected — Mercado Pago verificado aparte (§4.0)', () => {
  it('keeps the mpVerified line (never declared) apart from an unverified alias-transfer line of the same method', () => {
    const result = computeShiftExpected(
      lines({
        otherMethodLines: [
          { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true, collected: 1000, refunded: 100 },
          { method: 'MERCADOPAGO', customKey: 'alias-mp', methodLabel: 'Alias MP', mpVerified: false, collected: 400, refunded: 0 },
        ],
      }),
    );

    const verified = result.otherMethods.find((line) => line.mpVerified);
    const unverified = result.otherMethods.find((line) => !line.mpVerified);

    expect(verified).toEqual({ method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true, expected: 900 });
    expect(unverified).toEqual({ method: 'MERCADOPAGO', customKey: 'alias-mp', methodLabel: 'Alias MP', mpVerified: false, expected: 400 });
  });
});
