import type {
  CashShiftMethodTotalWrite,
  ShiftExpected,
  ShiftMoneyLines,
} from '@/features/cash-registers/types/cash-registers.types';

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Build Cash Shift Method Totals
 *
 * Pure. The frozen per-method rows a close writes — counted or not (spec
 * §4.0 "Cerrar" / "Cerrar sin conteo", model comment on
 * `CashShiftMethodTotal`): one `CASH` row plus one per other method key, in
 * the same order as `moneyLines.otherMethodLines`/`expected.otherMethods`
 * (`computeShiftExpected` maps 1:1 over them).
 *
 * `declaredCash` is the counted cash (`null` on an auto-close, §4.5 "sin
 * conteo" — nobody counted anything). `declaredByKey` are the non-cash
 * declared amounts from the close form, keyed by `method:customKey`
 * (hallazgo 13); ignored for an `mpVerified` row, which is never declared
 * either way.
 */
export function buildCashShiftMethodTotals(
  moneyLines: ShiftMoneyLines,
  expected: ShiftExpected,
  declaredCash: number | null,
  declaredByKey: ReadonlyMap<string, number> = new Map(),
): CashShiftMethodTotalWrite[] {
  return [
    {
      method: 'CASH',
      customKey: null,
      methodLabel: null,
      mpVerified: false,
      collected: moneyLines.cashCollected,
      refunded: moneyLines.cashRefundedFromDrawer,
      movementsNet: round2(moneyLines.movementsIncome - moneyLines.movementsExpense),
      expected: expected.cash,
      declared: declaredCash,
    },
    ...moneyLines.otherMethodLines.map((line, index) => {
      const key = `${line.method}:${line.customKey ?? ''}`;
      return {
        method: line.method,
        customKey: line.customKey,
        methodLabel: line.methodLabel,
        mpVerified: line.mpVerified,
        collected: line.collected,
        refunded: line.refunded,
        movementsNet: 0,
        expected: expected.otherMethods[index].expected,
        declared: line.mpVerified ? null : declaredByKey.get(key) ?? null,
      };
    }),
  ];
}
