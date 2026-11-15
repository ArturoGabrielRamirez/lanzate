import {
  CASH_MOVEMENT_CATEGORIES_BY_TYPE,
  RESULT_CATEGORY_TREATMENT,
} from '@/features/cash-registers/constants/cash-registers.constants';
import type {
  BalanceExpenseSource,
  BalanceInfoLine,
  BalanceResult,
  BalanceResultInput,
  BalanceResultLine,
} from '@/features/cash-registers/types/cash-registers.types';

/** Rounded to cents; `-0` comes out as `0`, so a zero line never reads "-$ 0,00". */
const round2 = (value: number) => Math.round(value * 100) / 100 || 0;

function sumBy<T>(items: readonly T[], pick: (item: T) => number): number {
  return round2(items.reduce((sum, item) => sum + pick(item), 0));
}

/**
 * Compute Balance Result
 *
 * The balance "resultado" (S10, P4 (a), spec §4.14), discriminated: one line
 * per concept, signed (sales +, the rest −), and the total at the foot.
 *
 * - "Ventas sin impuestos": the completed orders' totals minus their tax.
 * - "Reembolsos": their succeeded refunds, minus the tax part of each one.
 * - With costs and expenses only (`withCosts`):
 *   - "Costo de lo vendido": the sold lines' cost minus what went back to stock;
 *   - one line per category that subtracts (`RESULT_CATEGORY_TREATMENT`:
 *     store expenses, salary advances, "Otro"), split into "de caja" (drawer
 *     movements) and "fuera de caja" (off-drawer expenses). Only the ones with
 *     an amount, in the order of the expense categories.
 *
 * Apart, in "Información (no resta)" (shown with or without costs): supplier
 * payments ("ya está en el costo de lo vendido") and withdrawals (owner's,
 * closing, and "Retirar efectivo" on a free register: "es plata que sale de la
 * caja, no un gasto"), each with where it left from. Incomes never enter the
 * result: they are in the cash flow's movements.
 *
 * `hasEstimatedCosts` is reported only with costs: without them there is no cost to warn about.
 *
 * Pure: no database, no clock.
 */
export function computeBalanceResult(input: BalanceResultInput, options: { withCosts: boolean }): BalanceResult {
  const { salesAndCosts } = input;
  const expenseMovements = input.movements.filter((movement) => movement.type === 'EXPENSE');

  const lines: BalanceResultLine[] = [
    { kind: 'NET_SALES', amount: round2(salesAndCosts.salesGross - salesAndCosts.salesTax) },
    { kind: 'REFUNDS', amount: round2(-(salesAndCosts.refundsGross - salesAndCosts.refundsTax)) },
  ];

  const expenseCategories = CASH_MOVEMENT_CATEGORIES_BY_TYPE.EXPENSE;

  if (options.withCosts) {
    lines.push({ kind: 'COST_OF_GOODS', amount: round2(-(salesAndCosts.soldCost - salesAndCosts.restockedCost)) });

    for (const category of expenseCategories) {
      if (RESULT_CATEGORY_TREATMENT[category] !== 'SUBTRACTS') continue;
      const drawer = sumBy(expenseMovements.filter((movement) => movement.category === category), (movement) => movement.amount);
      const outside = sumBy(input.storeExpenses.filter((expense) => expense.category === category), (expense) => expense.amount);
      if (drawer !== 0) lines.push({ kind: 'EXPENSE', category, source: 'DRAWER', amount: -drawer });
      if (outside !== 0) lines.push({ kind: 'EXPENSE', category, source: 'OUTSIDE', amount: -outside });
    }
  }

  const info: BalanceInfoLine[] = [];
  for (const category of expenseCategories) {
    const treatment = RESULT_CATEGORY_TREATMENT[category];
    if (treatment !== 'INFO_ALREADY_IN_COST' && treatment !== 'INFO_CASH_OUT') continue;
    const amounts: Record<BalanceExpenseSource, number> = {
      DRAWER: sumBy(
        expenseMovements.filter((movement) => movement.category === category && movement.shiftId !== null),
        (movement) => movement.amount,
      ),
      BETWEEN_SHIFTS: sumBy(
        expenseMovements.filter((movement) => movement.category === category && movement.shiftId === null),
        (movement) => movement.amount,
      ),
      OUTSIDE: sumBy(input.storeExpenses.filter((expense) => expense.category === category), (expense) => expense.amount),
    };
    for (const source of ['DRAWER', 'BETWEEN_SHIFTS', 'OUTSIDE'] as const) {
      if (amounts[source] !== 0) info.push({ category, source, treatment, amount: amounts[source] });
    }
  }

  return {
    withCosts: options.withCosts,
    lines,
    total: sumBy(lines, (line) => line.amount),
    info,
    hasEstimatedCosts: options.withCosts && salesAndCosts.hasEstimatedCosts,
  };
}
