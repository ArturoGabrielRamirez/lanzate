import type {
  BalancePaymentGroup,
  BalanceRefundMedium,
  CashAlertKind,
  CashMovementCategoriesByType,
  ResultCategoryTreatment,
} from '@/features/cash-registers/types/cash-registers.types';

import type { CashMovementCategory, CashShiftStatus, Prisma } from '@prisma/client';

/** Name of the register created with every branch (spec §4.2). Just a name: there is no "main" flag. */
export const DEFAULT_MAIN_REGISTER_NAME = 'Caja principal';

/**
 * Stored `reason` of the `EXPENSE / CLOSING_WITHDRAWAL` movement a close
 * writes (spec §4.5). System-generated data, like `DEFAULT_MAIN_REGISTER_NAME`
 * — not a UI label, so it isn't a translation key.
 */
export const CLOSING_WITHDRAWAL_REASON = 'Retiro de cierre';

/**
 * Stored `reason` of the `EXPENSE / SUPPLIER_PAYMENT` movement that paying a
 * pending supplier payment writes when the person typed no reason (spec §4.8).
 * System-generated data, like `CLOSING_WITHDRAWAL_REASON`.
 */
export const SUPPLIER_PAYMENT_PAID_REASON = 'Pago a proveedor con plata asignada';

/**
 * Upper bound for counts and for amounts that come out of sums (opening and
 * closing counts, declared totals, closing withdrawal, count correction,
 * "Retirar efectivo", "Aportar efectivo"). Fits Decimal(14, 2), the type of
 * every money column of the cash tables (spec §3.2). Single amounts typed by
 * hand (a movement, a supplier payment, an expense) keep ORDER_MAX_TOTAL.
 */
export const CASH_AMOUNT_MAX = 99_999_999_999.99;

/**
 * An open shift older than this is "stale" (spec §4.13, S11): the card of the
 * cash-registers screen lists it (stage 13), and stage 15's alert uses the
 * same threshold.
 */
export const STALE_CASH_SHIFT_AFTER_MS = 24 * 60 * 60 * 1000;

/**
 * The `payload.kind` values of a `CASH_REGISTER_ALERT` notification (spec
 * §4.13). `SUPPLIER_PAYMENT_DIFFERENCE` is emitted since stage 16, from the
 * `SUPPLIER_PAYMENT_PAID` event. `OFFLINE_OPEN_CONFLICT` is emitted by the
 * offline opening since stage 19.
 */
export const CASH_ALERT_KINDS: readonly CashAlertKind[] = [
  'CLOSE_DIFFERENCE',
  'OPENING_DIFFERENCE',
  'LATE_ADJUSTMENT',
  'LARGE_EXPENSE',
  'STALE_SHIFT',
  'SHIFT_AUTO_CLOSED',
  'COUNT_CORRECTED',
  'SUPPLIER_PAYMENT_DIFFERENCE',
  'MOVEMENTS_AFTER_REVEAL',
  'OFFLINE_OPEN_CONFLICT',
];

/** Who gets every cash alert besides the owner (spec §4.13). */
export const CASH_ALERT_PERMISSION = 'can_supervise_cash_registers';

/** Rows per page of the shift history (spec §6.3, stage 13). */
export const CASH_SHIFT_HISTORY_PAGE_SIZE = 10;

/** Largest page the history action accepts: the paginator's biggest option (`PAGE_SIZE_OPTIONS`). */
export const CASH_SHIFT_HISTORY_MAX_PAGE_SIZE = 100;

/** Longest search the shift history accepts (register, branch or cashier name). */
export const CASH_SHIFT_HISTORY_SEARCH_MAX_LENGTH = 100;

/** Argentine days the balance shows when the URL brings none (stage 17): the last week, today included. */
export const BALANCE_DEFAULT_RANGE_DAYS = 7;

/**
 * Longest balance period, in Argentine days, both ends included (stage 17):
 * the balance reads its rows one by one, so a longer range moves `from`
 * forward and the screen says so.
 */
export const BALANCE_MAX_RANGE_DAYS = 366;

/** The balance's payment groups, in the order they are shown (spec §4.14): shifts, no shift, online. */
export const BALANCE_PAYMENT_GROUPS: readonly BalancePaymentGroup[] = ['REGISTER', 'NO_REGISTER', 'ONLINE'];

/** The field of a `BalanceCollectedDay` that holds each group's amount. */
export const BALANCE_DAY_FIELD: Readonly<Record<BalancePaymentGroup, 'register' | 'noRegister' | 'online'>> = {
  REGISTER: 'register',
  NO_REGISTER: 'noRegister',
  ONLINE: 'online',
};

/** The balance's refund mediums, in the order they are shown (spec §4.14). */
export const BALANCE_REFUND_MEDIUMS: readonly BalanceRefundMedium[] = ['DRAWER', 'OUTSIDE', 'MERCADOPAGO', 'UNKNOWN'];

/**
 * Movement categories per type (requirements §8). CLOSING_WITHDRAWAL is only
 * written by the close: the movement and the off-drawer expense schemas leave
 * it out.
 */
export const CASH_MOVEMENT_CATEGORIES_BY_TYPE: CashMovementCategoriesByType = {
  EXPENSE: [
    'SUPPLIER_PAYMENT',
    'STORE_EXPENSE',
    'SALARY_ADVANCE',
    'OWNER_WITHDRAWAL',
    'CLOSING_WITHDRAWAL',
    'OTHER_EXPENSE',
  ],
  INCOME: ['CHANGE_FUND', 'OWNER_CONTRIBUTION', 'SUPPLIER_REFUND', 'OTHER_INCOME'],
};

/**
 * What a person can pick in the POS movement dialog (stage 10): every category
 * of the type but CLOSING_WITHDRAWAL, which only a close writes (spec §4.7).
 */
export const RECORDABLE_MOVEMENT_CATEGORIES_BY_TYPE: CashMovementCategoriesByType = {
  EXPENSE: CASH_MOVEMENT_CATEGORIES_BY_TYPE.EXPENSE.filter((category) => category !== 'CLOSING_WITHDRAWAL'),
  INCOME: CASH_MOVEMENT_CATEGORIES_BY_TYPE.INCOME,
};

/**
 * What an off-drawer expense can be (spec §4.15, stage 18): the expense
 * categories but CLOSING_WITHDRAWAL, the same list the POS movement dialog
 * offers for an expense.
 */
export const STORE_EXPENSE_CATEGORIES: readonly CashMovementCategory[] = RECORDABLE_MOVEMENT_CATEGORIES_BY_TYPE.EXPENSE;

/** Longest description of an off-drawer expense (stage 18); the reason keeps the 500 of a movement. */
export const STORE_EXPENSE_DESCRIPTION_MAX_LENGTH = 1000;

/**
 * The "Toda la tienda" option of the new-expense dialog's branch field (stage
 * 18): a select item can't have an empty value, so the dialog uses this one
 * and sends `branchId: null` to the action, which never sees it.
 */
export const STORE_EXPENSE_WHOLE_STORE_VALUE = '__whole_store__';

/** The categories that ask for the supplier's name (spec §4.7). */
export const SUPPLIER_MOVEMENT_CATEGORIES: readonly CashMovementCategory[] = ['SUPPLIER_PAYMENT', 'SUPPLIER_REFUND'];

/**
 * How each category counts in the balance "resultado" (P4 (a), spec §4.14):
 * store expenses, salary advances and "Otro" subtract, from a drawer or
 * outside one; supplier payments are already in the cost of goods sold;
 * withdrawals are money leaving the drawer; incomes never enter the result.
 */
export const RESULT_CATEGORY_TREATMENT: Readonly<Record<CashMovementCategory, ResultCategoryTreatment>> = {
  STORE_EXPENSE: 'SUBTRACTS',
  SALARY_ADVANCE: 'SUBTRACTS',
  OTHER_EXPENSE: 'SUBTRACTS',
  SUPPLIER_PAYMENT: 'INFO_ALREADY_IN_COST',
  OWNER_WITHDRAWAL: 'INFO_CASH_OUT',
  CLOSING_WITHDRAWAL: 'INFO_CASH_OUT',
  CHANGE_FUND: 'NOT_IN_RESULT',
  OWNER_CONTRIBUTION: 'NOT_IN_RESULT',
  SUPPLIER_REFUND: 'NOT_IN_RESULT',
  OTHER_INCOME: 'NOT_IN_RESULT',
};

/**
 * Stage 19 (spec §4.16, Horacio's decision 2): the Prisma filter for a shift
 * that is still open — `OPEN`, or `CONFLICT` without `closedAt` (a
 * "choque sin conexión" keeps its status after its close). It blocks
 * archiving the branch and closing the store, and the abandoned-store cron
 * closes it, like an open one. Same rule as `isCashShiftStillOpen`.
 */
export const STILL_OPEN_CASH_SHIFT_WHERE: Prisma.CashShiftWhereInput = {
  OR: [{ status: 'OPEN' }, { status: 'CONFLICT', closedAt: null }],
};

/**
 * Stage 19 correction (review 2, finding 2): the statuses of a closed shift
 * in the shift history and the balance's differences — `CLOSED`, and a
 * `CONFLICT` one already closed. Always used with `closedAt: { not: null }`,
 * the same rule as `isCashShiftClosed`, so the two readings show the same
 * shifts and their numbers match.
 */
export const CLOSED_CASH_SHIFT_STATUSES: CashShiftStatus[] = ['CLOSED', 'CONFLICT'];

/**
 * Stage 19 correction (review 2, minor 6): the `adjustmentKind` of the
 * `LATE_ADJUSTMENT` alert for a late offline movement. The adjustment itself
 * is written as `LATE_OFFLINE_SALE` (a kind of its own would need a
 * migration); the alert text tells it apart.
 */
export const LATE_OFFLINE_MOVEMENT_ALERT_KIND = 'LATE_OFFLINE_MOVEMENT' as const;

/**
 * Stage 19: id prefix of a movement recorded without connection on a
 * device-local shift, shown in the POS before the queue uploads it. It has no
 * server row yet, so it cannot be voided.
 */
export const LOCAL_CASH_MOVEMENT_ID_PREFIX = 'local:';
