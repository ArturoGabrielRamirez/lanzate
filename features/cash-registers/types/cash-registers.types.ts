import type { CashMovementCategory, CashMovementType, CashRegisterMode } from '@prisma/client';

/**
 * A store's cash settings, with the release flag already applied (the mode is
 * DISABLED for a store outside it) and the amounts as numbers. A store without
 * a settings row gets the defaults.
 */
export interface StoreCashSettingsRow {
  mode: CashRegisterMode;
  /** Difference accepted at close without a reason or an alert */
  closeTolerance: number;
  blindClose: boolean;
  /** An expense movement at or above this notifies the owner; null = off */
  largeExpenseThreshold: number | null;
}

/** One cash register, amounts as numbers. */
export interface CashRegisterRow {
  id: string;
  storeId: string;
  branchId: string;
  name: string;
  /** Cash left inside at the last close, minus any "Retirar efectivo" since */
  lastClosedCash: number;
  deletedAt: Date | null;
  createdAt: Date;
}

export interface CreateCashRegisterDataInput {
  storeId: string;
  branchId: string;
  name: string;
}

/** Movement categories allowed for each movement type. */
export type CashMovementCategoriesByType = Readonly<Record<CashMovementType, readonly CashMovementCategory[]>>;

/**
 * How a movement category counts in the balance "resultado" (P4 (a)):
 * - SUBTRACTS: an expense that lowers the result;
 * - INFO_ALREADY_IN_COST: shown apart, does not subtract (it is already in the cost of goods sold);
 * - INFO_CASH_OUT: shown apart, does not subtract (money that leaves the drawer, not an expense);
 * - NOT_IN_RESULT: incomes; only in the cash flow.
 */
export type ResultCategoryTreatment =
  | 'SUBTRACTS'
  | 'INFO_ALREADY_IN_COST'
  | 'INFO_CASH_OUT'
  | 'NOT_IN_RESULT';

/** What blockedRegistersByPlan needs from each active register. */
export interface PlanLimitedRegister {
  id: string;
  branchId: string;
  createdAt: Date;
}
