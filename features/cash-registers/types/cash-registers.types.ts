import type { CashMovementCategory, CashMovementType, CashRegisterMode, OrderPaymentMethod } from '@prisma/client';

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

/**
 * What `getCashActorContext` derives from `StoreAccessContext` (spec §4.0).
 * The owner has everything (R5): `isOwner` true implies the other three true.
 */
export interface CashActorContext {
  isOwner: boolean;
  /** `can_operate_cash_register`, or the owner */
  canOperate: boolean;
  /** `can_record_cash_movements`, or the owner */
  canRecordMovements: boolean;
  /** `can_supervise_cash_registers`, or the owner */
  isSupervisor: boolean;
}

/** A register an actor could open a shift on (`listOpenableRegistersAction`, spec §4.3). */
export interface OpenableCashRegisterRow {
  id: string;
  name: string;
  /** "En el cierre anterior quedaron $X" */
  lastClosedCash: number;
  status: 'FREE' | 'IN_USE' | 'PLAN_BLOCKED';
}

export interface OpenCashShiftInput {
  storeId: string;
  branchId: string;
  registerId: string;
  countedCash: number;
  differenceReason?: string;
  clientReferenceId?: string;
}

export interface OpenCashShiftActor {
  userId: string;
  /** The owner always operates (R5): skips `lockActiveCashOperatorData`. */
  isOwner: boolean;
}

export interface OpenCashShiftResult {
  shiftId: string;
  registerId: string;
  registerName: string;
  branchId: string;
  openedAt: Date;
  openingExpectedCash: number;
  openingCountedCash: number;
  openingDifference: number;
}

/**
 * One method's collected/refunded for a shift (spec §4.0 "Esperado de
 * efectivo"). Never CASH — CASH's collected/refunded live apart in
 * `ShiftMoneyLines` because a cash refund can land on a shift that collected
 * no cash payments at all (it comes out of the REFUNDER's current drawer,
 * not the original sale's shift).
 */
export interface ShiftMoneyMethodLine {
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  /** MERCADOPAGO only: true for payments confirmed against MP (`mpPaymentId`), never declared. */
  mpVerified: boolean;
  collected: number;
  /** MP refunds of payments collected in this shift by this method (informational). */
  refunded: number;
}

/** Raw sums `computeShiftExpected` needs — everything it does is arithmetic on these. */
export interface ShiftMoneyLines {
  openingCountedCash: number;
  /** CAPTURED CASH payments, cashShiftId = this shift */
  cashCollected: number;
  /** `OrderRefund(SUCCEEDED, cashSource CASH_DRAWER, cashShiftId = this shift)` — this shift's OWN drawer, not the original sale's */
  cashRefundedFromDrawer: number;
  /** INCOME movements, not voided */
  movementsIncome: number;
  /** EXPENSE movements, not voided, category ≠ CLOSING_WITHDRAWAL */
  movementsExpense: number;
  /** Every method but CASH */
  otherMethodLines: ShiftMoneyMethodLine[];
}

/** One non-cash method's expected, by `computeShiftExpected` (informational, never declared for `mpVerified` rows). */
export interface ShiftExpectedByMethod {
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  mpVerified: boolean;
  expected: number;
}

export interface ShiftExpected {
  cash: number;
  otherMethods: ShiftExpectedByMethod[];
}

export interface CashShiftMovementRow {
  id: string;
  type: CashMovementType;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  createdAt: Date;
  createdByUserId: string;
  voidedAt: Date | null;
}

export interface CashShiftPendingSupplierPaymentRow {
  id: string;
  supplierName: string;
  assignedAmount: number;
  note: string | null;
  createdAt: Date;
}

/**
 * The actor's own open shift, as `getCashShiftSummaryData` reads it — always
 * with every sum computed. `getMyCashShiftAction` strips the sums with
 * `applyBlindVisibility` before answering a cashier under a blind close
 * (spec §4.4).
 */
export interface CashShiftSummary {
  shiftId: string;
  register: { id: string; name: string };
  branch: { id: string; name: string };
  openedAt: Date;
  salesCount: number;
  movements: CashShiftMovementRow[];
  pendingSupplierPayments: CashShiftPendingSupplierPaymentRow[];
  expected: ShiftExpected;
  collectedByMethod: ShiftMoneyMethodLine[];
  movementsTotal: { income: number; expense: number };
}

/** A `CashShiftSummary` with the sums optional, after `applyBlindVisibility` strips them for a blind cashier. */
export type VisibleCashShiftSummary = Omit<CashShiftSummary, 'expected' | 'collectedByMethod' | 'movementsTotal'> & {
  expected?: ShiftExpected;
  collectedByMethod?: ShiftMoneyMethodLine[];
  movementsTotal?: { income: number; expense: number };
};

export interface GetMyCashShiftResult {
  settings: { mode: CashRegisterMode; blindClose: boolean };
  shift: VisibleCashShiftSummary | null;
  canOperate: boolean;
  isSupervisor: boolean;
}

/** One cash register, locked (`cash-locks.data.ts`). */
export interface LockedCashRegister {
  id: string;
  storeId: string;
  branchId: string;
  name: string;
  lastClosedCash: number;
  deletedAt: Date | null;
}

/** One shift, locked (`cash-locks.data.ts`). */
export interface LockedCashShift {
  id: string;
  storeId: string;
  branchId: string;
  registerId: string;
  status: 'OPEN' | 'CLOSED' | 'CONFLICT';
  openedByUserId: string;
}

export interface LastClosedShiftRow {
  id: string;
}

export interface CreateCashShiftInput {
  storeId: string;
  branchId: string;
  registerId: string;
  openedByUserId: string;
  openingExpectedCash: number;
  openingCountedCash: number;
  openingDifferenceReason: string | null;
  previousShiftId: string | null;
  clientReferenceId: string | null;
}

export interface CreatedCashShift {
  id: string;
  openedAt: Date;
}

/** One cash-registers event, for `notifyCashEvent` (spec §4.13). More kinds are added by the stages that reach them. */
export type CashEvent = CashShiftOpenedEvent;

export interface CashShiftOpenedEvent {
  kind: 'SHIFT_OPENED';
  storeId: string;
  actorUserId: string;
  shiftId: string;
  /** counted − expected at opening; 0 = no difference, nothing to alert about from stage 15 on either. */
  openingDifference: number;
}
