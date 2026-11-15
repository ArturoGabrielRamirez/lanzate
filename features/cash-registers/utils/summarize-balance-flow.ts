import {
  BALANCE_DAY_FIELD,
  BALANCE_PAYMENT_GROUPS,
  BALANCE_REFUND_MEDIUMS,
  CASH_MOVEMENT_CATEGORIES_BY_TYPE,
} from '@/features/cash-registers/constants/cash-registers.constants';
import type {
  BalanceCollectedDay,
  BalanceCollectedLine,
  BalanceDifferenceLine,
  BalanceFlow,
  BalanceFlowInput,
  BalanceMovementLine,
  BalancePaymentGroup,
  BalancePaymentRow,
  BalanceRefundLine,
  BalanceRefundMedium,
  BalanceRefundRow,
  BalanceStoreExpenseLine,
} from '@/features/cash-registers/types/cash-registers.types';
import { computeExplainedDifference } from '@/features/cash-registers/utils/compute-explained-difference';
import { groupByArgentinaDay } from '@/features/cash-registers/utils/group-by-argentina-day';

/** Rounded to cents; `-0` (a negative sum that rounds to zero) comes out as `0`, so it never reads "-$ 0,00". */
const round2 = (value: number) => Math.round(value * 100) / 100 || 0;

const MOVEMENT_ORDER = [...CASH_MOVEMENT_CATEGORIES_BY_TYPE.INCOME, ...CASH_MOVEMENT_CATEGORIES_BY_TYPE.EXPENSE];

/**
 * The group of a captured payment (spec §4.14): "en cajas" if it has a shift;
 * "cobros online" if it has none, was confirmed against Mercado Pago and its
 * order came from the online store; "sin caja" otherwise.
 */
export function classifyBalancePayment(payment: BalancePaymentRow): BalancePaymentGroup {
  if (payment.cashShiftId !== null) return 'REGISTER';
  if (payment.hasMpPaymentId && payment.channel === 'STOREFRONT') return 'ONLINE';
  return 'NO_REGISTER';
}

/**
 * Where a refund's money went out (spec §4.14): the medium a local refund
 * recorded (drawer or outside it, §4.10); otherwise Mercado Pago when it went
 * back through MP; otherwise "sin dato" (local refunds from before cash
 * registers, or from a store in "Sin cajas", which record no medium).
 */
export function classifyBalanceRefund(refund: BalanceRefundRow): BalanceRefundMedium {
  if (refund.cashSource === 'CASH_DRAWER') return 'DRAWER';
  if (refund.cashSource === 'OUTSIDE_DRAWER') return 'OUTSIDE';
  if (refund.isMercadoPago) return 'MERCADOPAGO';
  return 'UNKNOWN';
}

function summarizeCollected(payments: readonly BalancePaymentRow[]): Pick<BalanceFlow, 'collected' | 'collectedTotals' | 'collectedTotal' | 'collectedByDay'> {
  const byKey = new Map<string, BalanceCollectedLine>();
  for (const payment of payments) {
    const group = classifyBalancePayment(payment);
    const key = `${group}|${payment.method}|${payment.customKey ?? ''}`;
    const line = byKey.get(key);
    if (line) {
      line.amount = round2(line.amount + payment.amount);
      line.count += 1;
      line.methodLabel = line.methodLabel ?? payment.methodLabel;
    } else {
      byKey.set(key, {
        group,
        method: payment.method,
        customKey: payment.customKey,
        methodLabel: payment.methodLabel,
        amount: round2(payment.amount),
        count: 1,
      });
    }
  }

  const collected = [...byKey.values()].sort(
    (a, b) => BALANCE_PAYMENT_GROUPS.indexOf(a.group) - BALANCE_PAYMENT_GROUPS.indexOf(b.group) || b.amount - a.amount,
  );

  const collectedTotals: Record<BalancePaymentGroup, number> = { REGISTER: 0, NO_REGISTER: 0, ONLINE: 0 };
  for (const line of collected) collectedTotals[line.group] = round2(collectedTotals[line.group] + line.amount);

  const collectedByDay: BalanceCollectedDay[] = groupByArgentinaDay(payments, (payment) => payment.paidAt).map(({ day, items }) => {
    const dayTotals: BalanceCollectedDay = { day, register: 0, noRegister: 0, online: 0, total: 0 };
    for (const payment of items) {
      const field = BALANCE_DAY_FIELD[classifyBalancePayment(payment)];
      dayTotals[field] = round2(dayTotals[field] + payment.amount);
      dayTotals.total = round2(dayTotals.total + payment.amount);
    }
    return dayTotals;
  });

  return {
    collected,
    collectedTotals,
    collectedTotal: round2(collectedTotals.REGISTER + collectedTotals.NO_REGISTER + collectedTotals.ONLINE),
    collectedByDay,
  };
}

function summarizeRefunds(refunds: readonly BalanceRefundRow[]): BalanceRefundLine[] {
  const lines = new Map<BalanceRefundMedium, BalanceRefundLine>();
  for (const refund of refunds) {
    const medium = classifyBalanceRefund(refund);
    const line = lines.get(medium) ?? { medium, amount: 0, count: 0 };
    line.amount = round2(line.amount + refund.amount);
    line.count += 1;
    lines.set(medium, line);
  }
  return BALANCE_REFUND_MEDIUMS.flatMap((medium) => {
    const line = lines.get(medium);
    return line ? [line] : [];
  });
}

/**
 * Summarize Balance Flow
 *
 * The "Flujo de caja" view of the balance (spec §4.14), from the rows the
 * balance data functions read:
 * - collected per method and group ("en cajas", "sin caja", "cobros online"),
 *   per group, in total, and per Argentine day of `paidAt`;
 * - refunds per medium (drawer, outside it, Mercado Pago, "sin dato");
 * - movements per type and category, with "Retirar efectivo" / "Aportar
 *   efectivo" (no shift, §4.17) on their own line;
 * - differences per Argentine closing day, branch, register and cashier: the
 *   three numbers of each closed shift (`computeExplainedDifference`) added up.
 *   A shift closed without a count (and never corrected) adds nothing and is
 *   counted in `uncountedShifts`;
 * - off-drawer expenses per category.
 *
 * The register and cashier filters are already applied to payments, refunds
 * and shifts by their queries; the movements come for the whole branch filter
 * (the result needs them all) and are narrowed here. With either filter on,
 * the off-drawer expenses are left out: they belong to no register or cashier.
 *
 * Pure: no database, no clock.
 */
export function summarizeBalanceFlow(input: BalanceFlowInput): BalanceFlow {
  const hasCashScope = input.registerId !== null || input.cashierUserId !== null;

  const scopedMovements = input.movements.filter(
    (movement) =>
      (input.registerId === null || movement.registerId === input.registerId) &&
      (input.cashierUserId === null || movement.cashierUserId === input.cashierUserId),
  );
  const movementsByKey = new Map<string, BalanceMovementLine>();
  for (const movement of scopedMovements) {
    const betweenShifts = movement.shiftId === null;
    const key = `${movement.type}|${movement.category}|${betweenShifts ? 'between' : 'shift'}`;
    const line = movementsByKey.get(key) ?? { type: movement.type, category: movement.category, betweenShifts, amount: 0, count: 0 };
    line.amount = round2(line.amount + movement.amount);
    line.count += 1;
    movementsByKey.set(key, line);
  }
  const movements = [...movementsByKey.values()].sort(
    (a, b) =>
      MOVEMENT_ORDER.indexOf(a.category) - MOVEMENT_ORDER.indexOf(b.category) || Number(a.betweenShifts) - Number(b.betweenShifts),
  );

  const differencesByKey = new Map<string, BalanceDifferenceLine>();
  for (const { day, items } of groupByArgentinaDay(input.shifts, (shift) => shift.closedAt)) {
    for (const shift of items) {
      const key = `${day}|${shift.branchId}|${shift.registerId}|${shift.cashierUserId}`;
      const line = differencesByKey.get(key) ?? {
        day,
        branchName: shift.branchName,
        registerName: shift.registerName,
        cashierName: shift.cashierName,
        shiftsCount: 0,
        uncountedShifts: 0,
        closingDifference: 0,
        adjustmentsTotal: 0,
        explainedDifference: 0,
        correctionsCount: 0,
      };
      const numbers = computeExplainedDifference({
        closingExpectedCash: shift.closingExpectedCash,
        closingCountedCash: shift.closingCountedCash,
        correctedCountedCash: shift.correctedCountedCash,
        adjustments: shift.adjustments,
      });
      line.shiftsCount += 1;
      line.correctionsCount += shift.correctionsCount;
      line.adjustmentsTotal = round2(line.adjustmentsTotal + numbers.adjustmentsTotal);
      if (numbers.closingDifference !== null) line.closingDifference = round2(line.closingDifference + numbers.closingDifference);
      if (numbers.explainedDifference !== null) line.explainedDifference = round2(line.explainedDifference + numbers.explainedDifference);
      else line.uncountedShifts += 1;
      differencesByKey.set(key, line);
    }
  }
  // Newest closing day first, then branch, register and cashier by name
  const differences = [...differencesByKey.values()].sort(
    (a, b) =>
      b.day.localeCompare(a.day) ||
      a.branchName.localeCompare(b.branchName) ||
      a.registerName.localeCompare(b.registerName) ||
      (a.cashierName ?? '').localeCompare(b.cashierName ?? ''),
  );

  const storeExpensesByCategory = new Map<string, BalanceStoreExpenseLine>();
  if (!hasCashScope) {
    for (const expense of input.storeExpenses) {
      const line = storeExpensesByCategory.get(expense.category) ?? { category: expense.category, amount: 0, count: 0 };
      line.amount = round2(line.amount + expense.amount);
      line.count += 1;
      storeExpensesByCategory.set(expense.category, line);
    }
  }
  const storeExpenses = [...storeExpensesByCategory.values()].sort(
    (a, b) => MOVEMENT_ORDER.indexOf(a.category) - MOVEMENT_ORDER.indexOf(b.category),
  );

  const refunds = summarizeRefunds(input.refunds);

  return {
    ...summarizeCollected(input.payments),
    refunds,
    refundsTotal: round2(refunds.reduce((sum, line) => sum + line.amount, 0)),
    movements,
    differences,
    storeExpenses,
    storeExpensesTotal: round2(storeExpenses.reduce((sum, line) => sum + line.amount, 0)),
  };
}
