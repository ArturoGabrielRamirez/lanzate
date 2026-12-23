import type { MediaItem } from '@/features/global/types/media.types';
import type { OfflineSaleWarning } from '@/features/sales/types/pos-order-rules.types';
import type { PosBranchesStatus } from '@/features/sales/types/pos.types';

import type {
  CashMovementCategory,
  CashMovementType,
  CashRegisterMode,
  CashShiftAdjustmentKind,
  CashShiftCloseKind,
  CashShiftStatus,
  OrderChannel,
  OrderPaymentMethod,
  OrderPaymentTxnStatus,
  Prisma,
  RefundCashSource,
  SupplierPaymentStatus,
} from '@prisma/client';
import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';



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

/** Result of `listOpenableRegistersAction` in the open-shift dialog. */
export type RegistersState =
  | { kind: 'loading' }
  | { kind: 'error' }
  /** `offline`: the list kept on the device (stage 19), the server could not be asked. */
  | { kind: 'ready'; registers: OpenableCashRegisterRow[]; offline?: boolean };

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
  /**
   * Stage 10, filled by the shift summary (`getCashShiftSummaryData`) for the
   * movement list; the create/void answers leave them out.
   */
  supplierName?: string | null;
  /** Recorded after the blind close's reveal: "registrado al cierre" (spec §4.5). */
  recordedAfterReveal?: boolean;
  voidReason?: string | null;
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

/**
 * A non-cash method collected in the shift, WITHOUT any amount: what a blind
 * cashier gets so the close's step 2 can offer each method to declare
 * (stage 10, Horacio's decision (b)).
 */
export interface ShiftPaidMethod {
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  mpVerified: boolean;
}

/** A `CashShiftSummary` with the sums optional, after `applyBlindVisibility` strips them for a blind cashier. */
export type VisibleCashShiftSummary = Omit<CashShiftSummary, 'expected' | 'collectedByMethod' | 'movementsTotal'> & {
  expected?: ShiftExpected;
  collectedByMethod?: ShiftMoneyMethodLine[];
  movementsTotal?: { income: number; expense: number };
  /** Blind cashier only (in place of `expected.otherMethods`): the shift's non-cash methods, no amounts. */
  paidMethods?: ShiftPaidMethod[];
  /**
   * Stage 19: set only on a shift that exists on this device and not yet as a
   * normal open shift on the server (opened without connection, or its upload
   * answered CONFLICT). `shiftId` is then empty: the POS queues everything of
   * this shift (sales, movements, close) with this reference, and the server
   * translates it (spec §4.16).
   */
  clientReferenceId?: string;
  /** Stage 19: the upload of this device-local shift answered CONFLICT ("choque sin conexión"). */
  offlineConflict?: boolean;
};

export interface GetMyCashShiftResult {
  settings: {
    mode: CashRegisterMode;
    blindClose: boolean;
    /**
     * Stage 10: the close dialog asks for a reason past it (spec §4.5). Not a
     * sum, so a blind cashier gets it too. Always sent by the action; absent
     * is read as 0 (the server decides anyway).
     */
    closeTolerance?: number;
  };
  shift: VisibleCashShiftSummary | null;
  canOperate: boolean;
  /** Stage 10: `can_record_cash_movements` (or the owner) — "Ingreso/Egreso" and "Anular" in the POS. */
  canRecordMovements?: boolean;
  isSupervisor: boolean;
  /**
   * Only the owner sells without a shift in `REQUIRED` (§4.0 resolver): the
   * POS blocks everyone else, supervisors included (stage 9).
   */
  isOwner: boolean;
  /**
   * Stage 19 correction (review 2, finding 1): only when the POS asked about
   * its device-local shift (`clientReferenceId`): whether that shift is
   * already closed on the server. The POS then drops it and asks to open a
   * register.
   */
  localShiftClosed?: boolean;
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
  /**
   * Stage 19: a `CONFLICT` shift keeps its status after its close, so
   * `closedAt` is what tells an unclosed one (it blocks archiving and accepts
   * the device's sales and movements) from a closed one (it gets late
   * adjustments). The locks do not read it (their queries are unchanged);
   * `withConflictClosedAtData` fills it for a `CONFLICT` shift only.
   */
  closedAt?: Date | null;
}

/**
 * A shift's store, branch and register ids, read without a lock
 * (`getCashShiftLockTargetsData`, spec §4.5, §4.7): these three columns are
 * set once at opening and never updated, so reading them before a lock — or
 * before a transaction even opens — is safe. Tells the close/reveal/movement
 * actions what to lock and which store to check access against.
 */
export interface CashShiftLockTargets {
  storeId: string;
  branchId: string;
  registerId: string;
}

export interface LastClosedShiftRow {
  id: string;
}

/**
 * One shift with the extra fields the close flow needs (spec §4.5), locked
 * `FOR NO KEY UPDATE` by `lockCashShiftForCloseData`. Extends the bare
 * `LockedCashShift` fields: these columns never change concurrently once this
 * lock is held, so `closeCashShiftService`/`revealCashShiftCloseService`
 * never need a second read.
 */
export interface LockedCashShiftForClose extends LockedCashShift {
  openingCountedCash: number;
  revealedCountedCash: number | null;
  expectedRevealedAt: Date | null;
}

/** `CashActorContext` plus who is asking — what the close, reveal and movement services need (spec §4.5, §4.7). */
export interface CashShiftActor extends CashActorContext {
  userId: string;
}

export interface RevealCashShiftCloseInput {
  storeId: string;
  shiftId: string;
  countedCash: number;
}

export interface RevealCashShiftCloseResult {
  expectedCash: number;
  /** `revealedCountedCash − expectedCash` (the first count that gets remembered, §4.5). */
  difference: number;
}

/** One non-cash, non-`mpVerified` method the close form lets the cashier declare (spec §4.5, hallazgo 13). */
export interface CloseCashShiftDeclaredLine {
  method: OrderPaymentMethod;
  customKey?: string | null;
  amount: number;
}

export interface CloseCashShiftInput {
  shiftId: string;
  storeId: string;
  registerId: string;
  countedCash: number;
  declared?: CloseCashShiftDeclaredLine[];
  differenceReason?: string;
  withdrawal: number;
}

export interface CloseCashShiftResult {
  shiftId: string;
  closingExpectedCash: number;
  closingCountedCash: number;
  closingDifference: number;
  closingWithdrawal: number;
  leftInRegister: number;
}

/** Closed without a count (spec §4.5 "Cerrar sin conteo"), by the lifecycle paths of §4.12 (stages 14a/14b). */
export interface AutoCloseCashShiftResult {
  shiftId: string;
  closingExpectedCash: number;
  closeKind: CashShiftCloseKind;
}

/**
 * What the employee lifecycle transactions (remove, leave, take "Operar caja"
 * away — spec §4.12, stage 14a) hand back for the `SHIFT_AUTO_CLOSED` notice,
 * which is sent after the commit.
 */
export interface AutoClosedShiftOfEmployee {
  closed: AutoCloseCashShiftResult;
  cashierUserId: string;
}

/**
 * What keeps a branch from being archived on the cash-registers side (spec
 * §4.12, S7, stage 14b). All `false` for a store outside the release flag.
 */
export interface BranchCashBlockers {
  hasOpenShifts: boolean;
  hasCashInRegisters: boolean;
  hasPendingSupplierPayments: boolean;
}

/** A register that still has cash inside when its store closes (spec §4.12, Q3). */
export interface CashLeftInRegister {
  registerId: string;
  registerName: string;
  branchId: string;
  branchName: string;
  amount: number;
}

/**
 * What a closing store leaves behind on the cash-registers side (spec §4.12,
 * Q3): reported in the `STORE_DELETED` activity log, never blocked on.
 */
export interface StoreCashLeftovers {
  cashLeftInRegisters: CashLeftInRegister[];
  pendingSupplierPaymentIds: string[];
}

/** One `OPEN` shift of a store the abandoned-store cron is about to close (spec §4.12, T16). */
export interface OpenCashShiftOfStore {
  shiftId: string;
  cashierUserId: string;
}

/** One `CashShiftMethodTotal` row, as written by a close (counted or not) — spec §4.0 "Cerrar". */
export interface CashShiftMethodTotalWrite {
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  mpVerified: boolean;
  collected: number;
  refunded: number;
  movementsNet: number;
  expected: number;
  /** CASH: counted; others: optional (§5); never set for an `mpVerified` row, or on an auto-close. */
  declared: number | null;
}

export interface CreateCashMovementInput {
  shiftId: string;
  storeId: string;
  type: CashMovementType;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  supplierName?: string | null;
}

/** What `createCashMovementData` needs besides the lock (registerId, recordedAfterReveal are derived by the service). */
export interface CreateCashMovementDataInput {
  storeId: string;
  registerId: string;
  shiftId: string;
  type: CashMovementType;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  supplierName: string | null;
  createdByUserId: string;
  recordedAfterReveal: boolean;
  /** Stage 16: the pending supplier payment this expense pays (unique); `null` or absent for every other movement. */
  supplierPaymentId?: string | null;
  /** Stage 19: the device time of a movement recorded without connection; the server's `now()` otherwise. */
  createdAt?: Date;
}

export interface VoidCashMovementInput {
  movementId: string;
  storeId: string;
  /** Read without a lock by the action (`getCashMovementLockTargetsData`) — immutable once the movement is created. */
  shiftId: string | null;
  reason: string;
}

/** A movement's store and shift ids, for the lookups before locking it (spec §4.7) — both immutable once created. */
export interface CashMovementLockTargets {
  storeId: string;
  shiftId: string | null;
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
  /** Stage 19: `CONFLICT` for an offline opening that lost (P2 (a)); `OPEN` otherwise (the column default). */
  status?: 'OPEN' | 'CONFLICT';
  /** Stage 19: the device time of an offline opening; the server's `now()` otherwise. */
  openedAt?: Date;
}

export interface CreatedCashShift {
  id: string;
  openedAt: Date;
}

/** One cash-registers event, for `notifyCashEvent` (spec §4.13). More kinds are added by the stages that reach them. */
export type CashEvent =
  | CashShiftOpenedEvent
  | CashShiftClosedEvent
  | CashMovementCreatedEvent
  | CashMovementVoidedEvent
  | CashRegisterWithdrawalEvent
  | CashRegisterContributionEvent
  | CashLateAdjustmentEvent
  | CashShiftAutoClosedEvent
  | CashShiftCountCorrectedEvent
  | CashOfflineOpenConflictEvent
  | CashSupplierPaymentAssignedEvent
  | CashSupplierPaymentUpdatedEvent
  | CashSupplierPaymentPaidEvent
  | CashSupplierPaymentCancelledEvent;

/**
 * A shift closed without a count by a lifecycle path (spec §4.12, §4.13
 * `SHIFT_AUTO_CLOSED`): the employee was removed, left, or lost "Operar caja".
 */
export interface CashShiftAutoClosedEvent {
  kind: 'SHIFT_AUTO_CLOSED';
  storeId: string;
  /** Who triggered it: the remover, the editor, or the employee who left. */
  actorUserId: string;
  shiftId: string;
  closeKind: CashShiftCloseKind;
  /** The cashier whose shift it was. */
  cashierUserId: string;
  /** What stays in the register (`lastClosedCash`): nobody counted. */
  closingExpectedCash: number;
}

export interface CashShiftOpenedEvent {
  kind: 'SHIFT_OPENED';
  storeId: string;
  actorUserId: string;
  shiftId: string;
  /** counted − expected at opening; 0 = no difference, nothing to alert about from stage 15 on either. */
  openingDifference: number;
}

export interface CashShiftClosedEvent {
  kind: 'SHIFT_CLOSED';
  storeId: string;
  actorUserId: string;
  shiftId: string;
  /** counted − expected at close; stage 15 alerts when it is over the tolerance. */
  difference: number;
}

export interface CashMovementCreatedEvent {
  kind: 'MOVEMENT_CREATED';
  storeId: string;
  actorUserId: string;
  shiftId: string;
  movementId: string;
  type: CashMovementType;
  category: CashMovementCategory;
  /** Stage 15 alerts the owner when an EXPENSE is at or above `largeExpenseThreshold`. */
  amount: number;
}

export interface CashMovementVoidedEvent {
  kind: 'MOVEMENT_VOIDED';
  storeId: string;
  actorUserId: string;
  shiftId: string;
  movementId: string;
}

export interface CashRegisterWithdrawalEvent {
  kind: 'REGISTER_WITHDRAWAL';
  storeId: string;
  actorUserId: string;
  registerId: string;
  movementId: string;
  /** Stage 15 alerts the owner when this is at or above `largeExpenseThreshold`. */
  amount: number;
}

export interface CashRegisterContributionEvent {
  kind: 'REGISTER_CONTRIBUTION';
  storeId: string;
  actorUserId: string;
  registerId: string;
  movementId: string;
  amount: number;
}

// --- Stage 16: pending supplier payments (spec §4.8) ---

export interface AssignSupplierPaymentInput {
  storeId: string;
  registerId: string;
  /** The register's branch, read without a lock by the action (`getCashRegisterLockTargetsData`) — immutable. */
  branchId: string;
  supplierName: string;
  assignedAmount: number;
  note: string | null;
  /** Also puts the assigned money into the register now (an `OWNER_CONTRIBUTION`). */
  contributeNow: boolean;
}

export interface AssignSupplierPaymentResult {
  supplierPaymentId: string;
}

export interface UpdateSupplierPaymentInput {
  storeId: string;
  supplierPaymentId: string;
  supplierName: string;
  assignedAmount: number;
  note: string | null;
}

export interface UpdateSupplierPaymentResult {
  supplierPaymentId: string;
}

export interface PaySupplierPaymentInput {
  storeId: string;
  supplierPaymentId: string;
  /** The payment's register, read without a lock by the action (`getSupplierPaymentLockTargetsData`) — immutable. */
  registerId: string;
  paidAmount: number;
  /** Optional: empty means `SUPPLIER_PAYMENT_PAID_REASON`. */
  reason: string | null;
}

export interface PaySupplierPaymentResult {
  supplierPaymentId: string;
  movementId: string;
  shiftId: string;
}

export interface CancelSupplierPaymentInput {
  storeId: string;
  supplierPaymentId: string;
  reason: string;
}

export interface CancelSupplierPaymentResult {
  supplierPaymentId: string;
}

/** A supplier payment, locked (`cash-locks.data.ts`). */
export interface LockedSupplierPayment {
  id: string;
  storeId: string;
  registerId: string;
  status: SupplierPaymentStatus;
  assignedAmount: number;
  supplierName: string;
}

/** A supplier payment's store, register and branch ids, read without a lock — all immutable once created (spec §4.8). */
export interface SupplierPaymentLockTargets {
  storeId: string;
  registerId: string;
  branchId: string;
}

export interface CreateSupplierPaymentDataInput {
  storeId: string;
  registerId: string;
  supplierName: string;
  assignedAmount: number;
  note: string | null;
  createdByUserId: string;
}

export interface CashSupplierPaymentAssignedEvent {
  kind: 'SUPPLIER_PAYMENT_ASSIGNED';
  storeId: string;
  actorUserId: string;
  registerId: string;
  supplierPaymentId: string;
  supplierName: string;
  assignedAmount: number;
  /** The money went into the register with the assignment. */
  contributed: boolean;
}

export interface CashSupplierPaymentUpdatedEvent {
  kind: 'SUPPLIER_PAYMENT_UPDATED';
  storeId: string;
  actorUserId: string;
  registerId: string;
  supplierPaymentId: string;
  before: { supplierName: string; assignedAmount: number };
  after: { supplierName: string; assignedAmount: number };
}

export interface CashSupplierPaymentPaidEvent {
  kind: 'SUPPLIER_PAYMENT_PAID';
  storeId: string;
  actorUserId: string;
  shiftId: string;
  registerId: string;
  supplierPaymentId: string;
  movementId: string;
  supplierName: string;
  assignedAmount: number;
  paidAmount: number;
}

export interface CashSupplierPaymentCancelledEvent {
  kind: 'SUPPLIER_PAYMENT_CANCELLED';
  storeId: string;
  actorUserId: string;
  registerId: string;
  supplierPaymentId: string;
  supplierName: string;
  assignedAmount: number;
  reason: string;
}

// --- Stage 5: store settings, register lifecycle, between-shifts movements (spec §4.1, §4.2, §4.17) ---

export interface UpdateStoreCashSettingsInput {
  storeId: string;
  mode: CashRegisterMode;
  closeTolerance: number;
  blindClose: boolean;
  largeExpenseThreshold: number | null;
}

export interface CreateCashRegisterInput {
  storeId: string;
  branchId: string;
  name: string;
}

export interface RenameCashRegisterInput {
  registerId: string;
  storeId: string;
  branchId: string;
  name: string;
}

export interface ArchiveCashRegisterInput {
  registerId: string;
  storeId: string;
  branchId: string;
}

/** A register's store and branch ids, read without a lock (spec §4.2, §4.17) — both immutable once the register is created. */
export interface CashRegisterLockTargets {
  storeId: string;
  branchId: string;
}

/** One register, as `listStoreCashRegistersData` reads it (spec §4.2 "Listar"), for the cash-registers screen (stage 6). */
export interface CashRegisterSummaryRow {
  id: string;
  name: string;
  branchId: string;
  branchName: string;
  status: 'FREE' | 'IN_USE' | 'PLAN_BLOCKED';
  /**
   * "Efectivo que quedó" (`lastClosedCash`). `null` when hidden: an `IN_USE`
   * register under a blind close, for a viewer who isn't a supervisor (spec
   * §4.2 "Listar") — same visibility rule as `applyBlindVisibility`.
   */
  lastClosedCash: number | null;
  /** Only set when `status` is `IN_USE`. `id` (stage 13): the shift detail link and closing someone else's shift. */
  openShift: { id: string; openedByUserId: string; openedAt: Date } | null;
  /** Stage 16: the register's `PENDING` supplier payments; always `[]` unless the viewer is a supervisor (spec §4.8). */
  pendingSupplierPayments: CashShiftPendingSupplierPaymentRow[];
  /** When the register's latest shift (open or closed) was opened; `null` if it never had one. */
  lastShiftOpenedAt: Date | null;
}

/** "Retirar efectivo" / "Aportar efectivo" on a free register, between shifts (spec §4.17). */
export interface RegisterCashBetweenShiftsInput {
  registerId: string;
  storeId: string;
  /** Only needed to contribute (locks the branch, spec §4.17 "Aportar"); withdrawing doesn't lock it. */
  branchId?: string;
  amount: number;
  reason: string;
}

export interface RegisterCashBetweenShiftsResult {
  movementId: string;
  /** `CashRegister.lastClosedCash` after the write. */
  lastClosedCash: number;
}

/**
 * What `recordRegisterCashBetweenShiftsData` writes (spec §4.17): the insert
 * of the shift-less movement and the register's `lastClosedCash` change. The
 * caller already holds every lock the operation needs — this takes none.
 */
export interface RecordRegisterCashBetweenShiftsInput {
  storeId: string;
  registerId: string;
  type: CashMovementType;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  createdByUserId: string;
}

// --- Stage 6: the cash-registers screen (spec §6.3) ---

/** A register row of the cash-registers screen: the summary plus the cashier's name when it is in use. */
export interface CashRegisterScreenRow extends CashRegisterSummaryRow {
  /** Display name of who opened the shift; `null` when free, or when the user is anonymized. */
  cashierName: string | null;
}

/** An active branch of the store, for grouping the registers and for the "new register" dialog. */
export interface CashRegistersScreenBranch {
  id: string;
  name: string;
  isMain: boolean;
}

/**
 * Everything `operations/cash-registers` reads to render (spec §6.3). `registers` is one page of the
 * filtered list; `total` is the filtered count and `page` the effective page (clamped to the last).
 * Without a query `getCashRegistersScreenData` returns every register (`pageSize` = their count).
 */
export interface CashRegistersScreenData {
  settings: StoreCashSettingsRow;
  branches: CashRegistersScreenBranch[];
  registers: CashRegisterScreenRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CashRegistersPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** What the viewer may do on the cash-registers screen (spec §7). */
export interface CashRegistersScreenPermissions {
  /** `can_manage_branches` or the owner: create, rename, archive (and the cash settings, now in `settings/pos`). */
  canConfigure: boolean;
  /** `can_supervise_cash_registers` or the owner: withdraw and contribute cash. */
  canSupervise: boolean;
  /** Stage 16: `can_record_cash_movements` or the owner: "Pagar" in the pending supplier payments table. */
  canRecordMovements: boolean;
}

export interface CashRegistersPageContentProps extends CashRegistersScreenData, CashRegistersScreenPermissions {
  storeId: string;
  /** Stage 13: the closing ticket link after closing someone else's shift, and the shift detail links. */
  subdomain: string;
  /** Stage 13, supervisors only (empty otherwise): open shifts past 24 h (spec §4.13, S11). */
  staleShifts: StaleCashShiftRow[];
  /** Stage 19, supervisors only (empty otherwise): unclosed `CONFLICT` shifts (Horacio's decision (a)). */
  conflictShifts?: StaleCashShiftRow[];
}

/** The filters of the cash-registers list (kept in the URL); an empty string means "all". */
export interface CashRegisterListFilters {
  search: string;
  branchId: string;
  status: string;
  /** `CASH_REGISTER_LIST_PENDING_ONLY` or empty. Only offered to supervisors (the only ones who get the payments). */
  pending: string;
  /** One of `CASH_REGISTER_LIST_SORTS`. */
  sort: string;
}

/** The filters plus the paging of the cash-registers list, as the server reads them from the URL. */
export type CashRegisterListQuery = CashRegisterListFilters & { page: number; pageSize: number };

export interface CashRegistersFiltersProps {
  branches: CashRegistersScreenBranch[];
  /** Offers the "pending supplier payments" filter. */
  canSupervise: boolean;
  /** Before the primary action at the end of the row (the store's cash mode). */
  trailing?: ReactNode;
  /** The row's CTA ("Nueva caja"). */
  primaryAction?: ReactNode;
}

export interface CashRegisterModeBadgeProps {
  /** The store's effective mode (release flag already applied). */
  mode: CashRegisterMode;
  subdomain: string;
  /** Shows the link to `settings/pos` (owner or `can_manage_branches`). */
  canConfigure: boolean;
}

export type RegisterCashBetweenShiftsDialogMode = 'withdraw' | 'contribute';

export interface CashRegisterRowProps extends Omit<CashRegistersScreenPermissions, 'canRecordMovements'> {
  register: CashRegisterScreenRow;
  /** The store's effective mode: "Aportar efectivo" is hidden in DISABLED (spec §4.17). */
  mode: CashRegisterMode;
  /** Name the register's branch under its name: the list is one table, so with several branches it says which. */
  showBranch?: boolean;
  onRename: (register: CashRegisterScreenRow) => void;
  onArchive: (register: CashRegisterScreenRow) => void;
  onMoveCash: (register: CashRegisterScreenRow, mode: RegisterCashBetweenShiftsDialogMode) => void;
  /** Stage 13, supervisor: close the register's open shift, whoever's it is (spec §6.3). */
  onCloseShift: (register: CashRegisterScreenRow) => void;
  /** Stage 16, supervisor: assign a supplier payment on this register (spec §4.8). */
  onAssignSupplierPayment: (register: CashRegisterScreenRow) => void;
  /** Stage 13: the store's subdomain, for the open shift's detail link. */
  subdomain: string;
}

/** Create (pick a branch, type a name) or rename (just the name) a register. */
export type CashRegisterFormDialogTarget =
  | { kind: 'create'; branchId: string }
  | { kind: 'rename'; register: CashRegisterScreenRow };

export interface CashRegisterFormDialogProps {
  storeId: string;
  target: CashRegisterFormDialogTarget;
  branches: CashRegistersScreenBranch[];
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

export interface CashRegisterFormValues {
  branchId: string;
  name: string;
}

export interface CashSettingsPanelProps {
  storeId: string;
  settings: StoreCashSettingsRow;
  /** After a successful save (the action already revalidates the pages that show the settings). */
  onSaved?: () => void;
}

export interface CashSettingsFormValues {
  storeId: string;
  mode: CashRegisterMode;
  closeTolerance: number | null;
  blindClose: boolean;
  /** Empty (null) = the large-expense alert is off. */
  largeExpenseThreshold: number | null;
}

export interface RegisterCashBetweenShiftsDialogProps {
  mode: RegisterCashBetweenShiftsDialogMode;
  register: CashRegisterScreenRow;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

export interface RegisterCashBetweenShiftsFormValues {
  registerId: string;
  amount: number | null;
  reason: string;
}

// --- Stage 7: sales and later payments linked to a shift (spec §4.0 resolver, §4.9) ---

/** What `resolvePaymentCashShift` is resolving the shift for (spec §4.0). */
export type PaymentCashShiftChannel = 'POS' | 'COUNTER' | 'REFUND';

export interface ResolvePaymentCashShiftInput {
  tx: Prisma.TransactionClient;
  storeId: string;
  actorUserId: string;
  actor: CashActorContext;
  /** Already read with `getStoreCashSettingsData` (so it carries the release flag). */
  settings: StoreCashSettingsRow;
  channel: PaymentCashShiftChannel;
  /** Some row is CASH (or the refund leaves the drawer). */
  hasCash: boolean;
  /** POS: the sale's branch. */
  branchId?: string;
  /**
   * Offline replay: what the device queued (`null` = it had no shift). Stage
   * 19: a shift the device opened without connection travels as its
   * `clientReferenceId`, translated here to the shift's id (spec §4.16).
   */
  offline?: { expectedShiftId: string | null; expectedShiftClientReferenceId?: string | null };
  /**
   * POS online: what the screen thinks is open. `undefined` = the screen
   * doesn't say (nothing is compared), `null` = the screen thinks there is none.
   */
  expectedShiftId?: string | null;
}

export interface ResolvePaymentCashShiftResult {
  shiftId: string | null;
  shiftStatus: 'OPEN' | 'CLOSED' | null;
  warnings: OfflineSaleWarning[];
}

/** One row of a late adjustment: one method touched, signed amount (+ raises the expected). */
export interface CashShiftAdjustmentRowInput {
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  amount: number;
}

/** What `createCashShiftAdjustmentsData` writes (spec §3.2): the rows of one event share `groupId`. */
export interface CreateCashShiftAdjustmentsInput {
  shiftId: string;
  groupId: string;
  kind: CashShiftAdjustmentKind;
  rows: CashShiftAdjustmentRowInput[];
  orderId?: string | null;
  orderPaymentId?: string | null;
  cashMovementId?: string | null;
  actorUserId?: string | null;
  reason?: string | null;
}

// --- Stage 8a: changes, voids and local refunds against a shift (spec §4.9, §4.10, §4.7) ---

export interface LockShiftForPaymentChangeInput {
  tx: Prisma.TransactionClient;
  /** The payment's `cashShiftId`; null/absent = "sin caja". */
  cashShiftId: string | null | undefined;
  actorUserId: string;
  /** What the actor may do with cash registers; absent = nothing beyond being the shift's own cashier. */
  actor?: CashActorContext;
  /** Mandatory when the shift is already closed. */
  reason?: string | null;
}

export interface LockShiftForPaymentChangeResult {
  shiftId: string;
  /** The shift is closed: the caller writes the adjustment rows. */
  closed: boolean;
}

export interface ResolveRefundCashSourceInput {
  tx: Prisma.TransactionClient;
  storeId: string;
  actorUserId: string;
  /** Absent = the caller is not part of cash registers (system, tests): refund as before. */
  actor?: CashActorContext;
  /** What the client chose; required (and used) only when the store's mode is not DISABLED. */
  cashSource?: RefundCashSource | null;
}

export interface ResolveRefundCashSourceResult {
  cashSource: RefundCashSource | null;
  cashShiftId: string | null;
}

export interface RefundCashCheckInput {
  orderId: string;
  amount: number;
  /** Which dialog asks (decides the permission): the manual refund (default) or cancelling with a deposit. */
  source?: 'REFUND' | 'CANCEL';
}

export interface RefundCashCheckResult {
  /** Never the amount itself, for the blind close (spec §4.10). */
  exceedsExpected: boolean;
}

/** A closed shift got a later adjustment (spec §4.9, §4.13): stage 15 notifies the owner and supervisors. */
export interface CashLateAdjustmentEvent {
  kind: 'LATE_ADJUSTMENT';
  storeId: string;
  /** null: Mercado Pago / the system (stage 8b). */
  actorUserId: string | null;
  shiftId: string;
  /**
   * Stage 19 (review 2, minor 6): a late offline movement is written as
   * `LATE_OFFLINE_SALE` (no kind of its own without a migration), but its
   * alert says what it is (`LATE_OFFLINE_MOVEMENT_ALERT_KIND`).
   */
  adjustmentKind: CashShiftAdjustmentKind | 'LATE_OFFLINE_MOVEMENT';
  orderId: string | null;
}

// --- Stage 8b: Mercado Pago refunds and chargebacks of a shift's payments (spec §4.11) ---

export interface RecordMpReversalAdjustmentResult {
  /** An `MP_REVERSAL` adjustment was written by THIS call (the caller announces `LATE_ADJUSTMENT` after the commit). */
  wrote: boolean;
  /** The closed shift the adjustment went to; null when nothing was written. */
  shiftId: string | null;
}

// --- Stage 9: the POS opens a shift and sells with it (spec §6.1) ---

/**
 * Where `useMyCashShift` stands (spec §6.1 "Carga y errores"):
 * - `unavailable`: outside the release flag, no store yet, or the FIRST load
 *   failed (the mode is unknown) — nothing about cash registers is shown;
 * - `loading`: the first load is on its way (the bar shows a skeleton);
 * - `ready`: `data` is the server's answer;
 * - `error`: a reload failed with a mode already known as other than
 *   `DISABLED` — `data` keeps the last answer (the queue still needs its
 *   shift id) and the bar shows a compact error with "Reintentar".
 */
export type MyCashShiftStatus = 'unavailable' | 'loading' | 'ready' | 'error';

export interface UseMyCashShiftResult {
  status: MyCashShiftStatus;
  /** The last successful answer; null until the first one arrives. */
  data: GetMyCashShiftResult | null;
  /**
   * Reloads the shift (after opening, closing, or a `CASH_SHIFT_CHANGED`) and
   * answers the fresh result: null outside the flag, when the request failed,
   * or when a newer request superseded it.
   */
  refresh: () => Promise<GetMyCashShiftResult | null>;
  /**
   * Stage 19 (spec §4.16): puts a device-local shift in place (opened without
   * connection, or answered CONFLICT), or drops it with `null` (closed, not
   * applied, removed from the queue). Kept on the device per store and user;
   * while it exists it wins over what the server answers. Optional so
   * hand-built states keep compiling.
   */
  setLocalShift?: (shift: VisibleCashShiftSummary | null) => void;
}

/** Options of `useMyCashShift`. */
export interface UseMyCashShiftOptions {
  /**
   * Stage 19 correction (review 2, finding 1): a load with connection found
   * the device-local shift already closed on the server and dropped it.
   */
  onLocalShiftClosed?: () => void;
  /**
   * The answer the POS startup already fetched (fast-load spec 6.1): `'pending'` while it has not
   * arrived (the hook waits, no request of its own), or the answer for one store. Without it the
   * hook asks `getMyCashShiftAction` itself, as always.
   */
  seed?: PosCashShiftSeed;
}

/** What `useMyCashShift` can start from instead of its own request. */
export type PosCashShiftSeed =
  | 'pending'
  | {
      storeId: string;
      /** The startup's answer; null when that part failed (the hook takes its failure path). */
      result: GetMyCashShiftResult | null;
      /** The device-local shift reference the startup sent with the request. */
      askedReference: string | null;
    };

/** What the POS reads about its cash shift (`PosCashShiftProvider`, mounted once by the POS page). */
export interface PosCashShiftContextValue extends UseMyCashShiftResult {
  /** Effective mode; null while unknown (loading, unavailable). */
  mode: CashRegisterMode | null;
  shift: VisibleCashShiftSummary | null;
  /**
   * What the sale sends as `cashShiftId` — always `string | null`, never
   * undefined (stage 7: an absent id is not compared). Null with the flag off,
   * in "Sin cajas", with the mode unknown, or without a shift.
   */
  cashShiftId: string | null;
  /** `REQUIRED`, no shift, not the owner: the POS cannot sell (the server would reject it). */
  isSaleBlocked: boolean;
  /**
   * The shift is still loading and this store was last seen in `REQUIRED`
   * (`isCashShiftSaleGatePending`): the POS waits instead of showing the sale
   * screen it might have to take back.
   */
  isSaleGatePending: boolean;
  isOpenDialogOpen: boolean;
  setOpenDialogOpen: (open: boolean) => void;
  /**
   * The POS asks to open a register (the "Cobrar" shortcut while blocked, a
   * `CASH_SHIFT_REQUIRED`): opens the dialog only for someone with "Operar
   * caja"; anyone else gets a toast saying so. `fresh` is a just-reloaded
   * answer that the context has not rendered yet. With no answer known at
   * all (fresh and the context's both null) it does nothing: the permission
   * is unknown and the server's toast already said what happened.
   */
  requestOpenDialog: (fresh?: GetMyCashShiftResult | null) => void;
  /**
   * Stage 19: the `clientReferenceId` of a device-local shift (then
   * `cashShiftId` is null). The POS queues every sale, movement and close of
   * that shift with it, also with connection, and the server translates it
   * (spec §4.16). Optional so hand-built values keep compiling; absent = none.
   */
  cashShiftClientReferenceId?: string | null;
}

export interface PosCashShiftProviderProps {
  storeId: string | undefined;
  /** Startup answer for the shift (see `UseMyCashShiftOptions.seed`). */
  seed?: PosCashShiftSeed;
  children: React.ReactNode;
}

/** One branch the open-shift dialog can pick. */
export interface OpenCashShiftDialogBranch {
  id: string;
  name: string;
}

export interface OpenCashShiftDialogProps {
  storeId: string;
  branches: OpenCashShiftDialogBranch[];
  /** The POS's current branch (the remembered one), preselected. */
  defaultBranchId: string | null;
  /** Whether `branches` finished loading: `ready`, or `error` if the load failed. */
  branchesStatus: PosBranchesStatus;
  /** Loads the branches again after a failed load. */
  onRetryBranches: () => void;
  onOpenChange: (open: boolean) => void;
  /** After the server opened the shift: the POS reloads its shift and pins the branch. */
  onOpened: (result: OpenCashShiftResult) => void;
}

export interface OpenCashShiftFormValues {
  branchId: string;
  registerId: string;
  countedCash: number | null;
  differenceReason: string;
}

export interface PosCashShiftRequiredStateProps {
  className?: string;
}

export interface PosCashShiftGatePendingProps {
  className?: string;
}

// --- Stage 10: the POS closes its shift and records movements (spec §4.5, §4.7, §6.1) ---

/**
 * What opens from the POS shift bar (`PosCashShiftDialogsContext`): the shift
 * panel, the close dialog and the movement dialog. Kept apart from
 * `PosCashShiftContextValue` so the shift's own context keeps its shape.
 * Each overlay is mounted once by the POS page, never inside the bar (which
 * remounts between the blueprint sheet and full screen) nor inside the panel
 * (closing the panel would unmount it).
 */
export interface PosCashShiftDialogsContextValue {
  isPanelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  isCloseDialogOpen: boolean;
  /** Closes the panel and opens the close dialog. */
  openCloseDialog: () => void;
  closeCloseDialog: () => void;
  /** The type the movement dialog opens with; null = closed. */
  movementDialogType: CashMovementType | null;
  /** Closes the panel and opens the movement dialog. */
  openMovementDialog: (type: CashMovementType) => void;
  closeMovementDialog: () => void;
  /** Stage 16: the pending supplier payment the pay dialog is open for; null = closed. */
  supplierPaymentToPay: CashShiftPendingSupplierPaymentRow | null;
  /** Closes the panel and opens the pay dialog for this payment. */
  openPaySupplierPaymentDialog: (payment: CashShiftPendingSupplierPaymentRow) => void;
  closePaySupplierPaymentDialog: () => void;
}

export interface PosCashShiftDialogsProviderProps {
  children: React.ReactNode;
}

/** The close dialog's steps (spec §6.1): checklist, count, result, withdrawal, done. */
export type CloseCashShiftStep = 'checklist' | 'count' | 'result' | 'withdrawal' | 'done';

/** One non-cash method of the shift in the close form (spec §4.5, hallazgo 13). */
export interface CloseCashShiftDeclaredFormLine {
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  /** Confirmed against MP: never declared, shown as "verificado por MP". */
  mpVerified: boolean;
  /** Null for a blind cashier, who never gets the per-method expected. */
  expected: number | null;
  /** Optional declared amount; null = not declared. */
  amount: number | null;
}

export interface CloseCashShiftFormValues {
  countedCash: number | null;
  declared: CloseCashShiftDeclaredFormLine[];
  differenceReason: string;
  withdrawal: number | null;
}

/** The shift as the close dialog captured it when it opened: it stays on screen after the close. */
export interface CloseCashShiftSnapshot {
  shiftId: string;
  registerName: string;
  branchName: string;
  /** Stage 19: the reference of a device-local shift (its `shiftId` is empty). */
  clientReferenceId?: string;
}

export interface UseCloseCashShiftOptions {
  /** The shift is not open anymore (closed elsewhere): the dialog closes. */
  onShiftGone: () => void;
  /** Stage 19: the store, for a close queued without connection. Without it the close never queues. */
  storeId?: string;
}

export interface UseCloseCashShiftResult {
  /** The whole close form, one across the steps (each step validates its own fields). */
  methods: UseFormReturn<CloseCashShiftFormValues>;
  step: CloseCashShiftStep;
  setStep: (step: CloseCashShiftStep) => void;
  snapshot: CloseCashShiftSnapshot | null;
  /**
   * Whether the closer sees the expected from the start (spec §4.5, Q1): not
   * a blind close, or the owner or a supervisor — also in their own shift.
   * Then step 2 shows it live and `revealCashShiftCloseAction` is never called.
   */
  seesExpectedLive: boolean;
  /** The expected cash on screen: live for whoever sees it, after the reveal for a blind cashier; null before. */
  expectedCash: number | null;
  /** `counted − expected`, null while either is unknown. */
  difference: number | null;
  /** The difference is past the store's tolerance (or the server said so): a reason is required. */
  reasonRequired: boolean;
  closeTolerance: number;
  /** What the server answered after closing (step 5). */
  result: CloseCashShiftResult | null;
  /**
   * Stage 19 (spec §4.16): the close goes without connection — no reveal and
   * no expected on screen (step 3 is skipped), and it is queued.
   */
  offlineClose?: boolean;
  /** Stage 19: the close was queued (step 5 says so; there is no server answer yet). */
  queuedOffline?: boolean;
  /**
   * Stage 19 correction (review 1, finding 1): the close goes through the
   * queue, with connection, because sales or movements of this shift are
   * still waiting there; it is uploaded after them. Only changes the notices.
   */
  queuedBehindPending?: boolean;
  isPending: boolean;
  /** Step 2 → 3: validates the count; a blind cashier reveals the expected here. */
  goToResult: () => void;
  /** Step 3 → 4: validates the reason when it is required. */
  goToWithdrawal: () => void;
  /** Step 4 → 5: closes the shift. */
  submitClose: () => void;
}

export interface CloseCashShiftDialogProps {
  storeId: string;
  /** The store's subdomain, for the closing ticket link of step 5 (stage 12). Without it, no link. */
  subdomain?: string;
  onOpenChange: (open: boolean) => void;
}

export interface CloseStepChecklistProps {
  storeId: string;
  shift: VisibleCashShiftSummary;
  canRecordMovements: boolean;
}

export interface CloseStepCountProps {
  seesExpectedLive: boolean;
  expectedCash: number | null;
  difference: number | null;
}

export interface CloseStepResultProps {
  expectedCash: number | null;
  difference: number | null;
  reasonRequired: boolean;
  closeTolerance: number;
}

export interface CloseStepWithdrawalProps {
  /** What was counted; the withdrawal can't go above it. */
  countedCash: number;
}

export interface CloseStepDoneProps {
  result: CloseCashShiftResult;
  registerName: string;
  /** Where "Imprimir ticket" opens (stage 12); without it the button is not shown. */
  receiptHref?: string | null;
}

export interface CashMovementDialogProps {
  storeId: string;
  shiftId: string;
  initialType: CashMovementType;
  /** Opened from inside another drawer-mobile dialog (the close dialog's checklist). */
  nested?: boolean;
  onOpenChange: (open: boolean) => void;
  /** After the server recorded it: the POS reloads its shift. */
  onDone: () => void;
}

export interface CashMovementFormValues {
  type: CashMovementType;
  category: CashMovementCategory | '';
  amount: number | null;
  reason: string;
  supplierName: string;
}

export interface CashSupplierNameFieldProps {
  storeId: string;
  /** The form field (react-hook-form) it writes to. */
  name: string;
  label: string;
  placeholder?: string;
}

// --- Stage 16: supplier payments components (spec §4.8, §6.1, §6.3) ---

export interface PendingSupplierPaymentsListProps {
  payments: CashShiftPendingSupplierPaymentRow[];
  /** Shows "Pagar" on each row. */
  canPay: boolean;
  onPay: (payment: CashShiftPendingSupplierPaymentRow) => void;
  /** The expected cash of the open shift, when the viewer sees it: enables the "reservados" line. */
  cashInRegister?: number;
}

export interface PaySupplierPaymentDialogProps {
  payment: CashShiftPendingSupplierPaymentRow;
  /** Opened from inside another drawer-mobile dialog (the close dialog's checklist). */
  nested?: boolean;
  onOpenChange: (open: boolean) => void;
  /** After the server paid it: the caller reloads. */
  onDone: () => void;
}

export interface PaySupplierPaymentFormValues {
  paidAmount: number | null;
  reason: string;
}

/** Assign on a register, or correct a pending payment. */
export type SupplierPaymentFormDialogTarget =
  | { kind: 'assign'; register: CashRegisterScreenRow }
  | { kind: 'edit'; payment: CashShiftPendingSupplierPaymentRow };

export interface SupplierPaymentFormDialogProps {
  storeId: string;
  target: SupplierPaymentFormDialogTarget;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

export interface SupplierPaymentFormValues {
  supplierName: string;
  assignedAmount: number | null;
  note: string;
  contributeNow: boolean;
}

export interface CancelSupplierPaymentDialogProps {
  payment: CashShiftPendingSupplierPaymentRow;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

export interface CancelSupplierPaymentFormValues {
  reason: string;
}

export interface SupplierPaymentsTableProps {
  /** The registers of one branch, each with its pending payments. */
  registers: CashRegisterScreenRow[];
  /** "Pagar" also needs the register `IN_USE`. */
  canRecordMovements: boolean;
  onEdit: (payment: CashShiftPendingSupplierPaymentRow) => void;
  onCancel: (payment: CashShiftPendingSupplierPaymentRow) => void;
  onPay: (payment: CashShiftPendingSupplierPaymentRow) => void;
}

export interface CashMovementListProps {
  movements: CashShiftMovementRow[];
  /** Shows "Anular" on the movements that can still be voided. */
  canVoid: boolean;
  /** Its void dialog opens from inside another drawer-mobile dialog. */
  nested?: boolean;
  /** After a movement was voided: the caller reloads. */
  onVoided: () => void;
  className?: string;
}

export interface VoidCashMovementDialogProps {
  movement: CashShiftMovementRow;
  nested?: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

export interface VoidCashMovementFormValues {
  reason: string;
}

/**
 * Which orders the POS's "últimas ventas" (drawer and widget) list (spec §6.1,
 * S1, requirements §13.4), decided by the server for whoever is looking:
 * - `store`: the whole store, as before — without an open shift, in "Sin
 *   cajas" and always outside the release flag;
 * - `shift`: only the sales of the viewer's open shift — orders with a payment
 *   of that shift, or created by that cashier since it was opened.
 */
export type PosOrdersScope =
  | { kind: 'store' }
  | { kind: 'shift'; shiftId: string; cashierUserId: string; openedAt: Date };

/** One method of the closing ticket, frozen at the close (`CashShiftMethodTotal`, S12). */
export interface CashShiftReceiptMethodLine {
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  mpVerified: boolean;
  collected: number;
  refunded: number;
  expected: number;
  declared: number | null;
}

/** The movements of the shift by category, voided ones and the closing withdrawal left out (S12). */
export interface CashShiftReceiptMovementLine {
  type: CashMovementType;
  category: CashMovementCategory;
  count: number;
  total: number;
}

export interface CashShiftReceiptSupplierPayment {
  id: string;
  supplierName: string;
  assignedAmount: number;
}

/** Everything the closing ticket prints (requirements S12, spec §6.3), read by `getCashShiftReceiptData`. */
export interface CashShiftReceipt {
  shiftId: string;
  openedByUserId: string;
  closedByUserId: string | null;
  registerName: string;
  branchName: string;
  cashierName: string | null;
  closedByName: string | null;
  openedAt: Date;
  /** null while the shift is open: the page answers `notFound()`. */
  closedAt: Date | null;
  closeKind: CashShiftCloseKind | null;
  openingCountedCash: number;
  methods: CashShiftReceiptMethodLine[];
  /** Cash refunded from the drawer during the shift (the CASH line's `refunded`). */
  cashRefunded: number;
  movements: CashShiftReceiptMovementLine[];
  closingExpectedCash: number | null;
  /** null: closed without a count (§4.5 "Cerrar sin conteo"). */
  closingCountedCash: number | null;
  closingDifference: number | null;
  closingDifferenceReason: string | null;
  closingWithdrawal: number | null;
  leftInRegister: number | null;
  /** The register's supplier payments still pending when the ticket is printed. */
  pendingSupplierPayments: CashShiftReceiptSupplierPayment[];
}

export interface CashShiftReceiptProps {
  receipt: CashShiftReceipt;
  store: { name: string; logoUrl?: string | null };
}

export interface CashShiftPrintPageProps {
  params: Promise<{ subdomain: string; shiftId: string; locale: string }>;
}

// --- Stage 13: shift history, shift detail, count corrections, closing someone else's shift (spec §4.6, §6.3, §7) ---

export interface CorrectCashShiftCountInput {
  shiftId: string;
  storeId: string;
  correctedCountedCash: number;
  reason: string;
}

export interface CorrectCashShiftCountResult {
  correctionId: string;
  shiftId: string;
  /** The count in force before this correction (the latest correction, or the close's); null: closed without a count. */
  previousCountedCash: number | null;
  correctedCountedCash: number;
}

/** A supervisor corrected a closed shift's count (spec §4.6, §4.13 `COUNT_CORRECTED`). */
export interface CashShiftCountCorrectedEvent {
  kind: 'COUNT_CORRECTED';
  storeId: string;
  actorUserId: string;
  shiftId: string;
  correctionId: string;
  previousCountedCash: number | null;
  correctedCountedCash: number;
}

/** One later adjustment, as `computeExplainedDifference` needs it: only CASH rows move the cash expected. */
export interface ExplainedDifferenceAdjustment {
  method: OrderPaymentMethod;
  amount: number;
}

export interface ExplainedDifferenceInput {
  /** Frozen at the close; null for a shift that is not closed. */
  closingExpectedCash: number | null;
  /** The close's own count; null: closed without a count. */
  closingCountedCash: number | null;
  /** The latest correction's count, if any (spec §4.6): it replaces the close's count in the explained difference. */
  correctedCountedCash: number | null;
  adjustments: ExplainedDifferenceAdjustment[];
}

/**
 * The three numbers of a closed shift (requirements §7, P7; spec T6):
 * - `closingDifference`: counted − expected, as the close left it;
 * - `adjustmentsTotal`: Σ of the later CASH adjustments (other methods are
 *   informational: they never touch the drawer);
 * - `explainedDifference`: counted (the corrected one if there is a
 *   correction) − (expected + `adjustmentsTotal`).
 * A difference is null when there is no count to compare.
 */
export interface ExplainedDifference {
  closingDifference: number | null;
  adjustmentsTotal: number;
  explainedDifference: number | null;
  /** The count the explained difference used (corrected or original); null without any. */
  effectiveCountedCash: number | null;
}

/** Filters of the shift history (spec §6.3): branch, register, cashier and dates (Argentine days, `YYYY-MM-DD`). */
export interface ListCashShiftsFilters {
  /** Free text matched against the register, branch and cashier names; empty = no search. */
  search?: string | null;
  branchId?: string | null;
  registerId?: string | null;
  cashierUserId?: string | null;
  /** First day included, `YYYY-MM-DD` (Argentina), by closing date. */
  from?: string | null;
  /** Last day included, `YYYY-MM-DD` (Argentina), by closing date. */
  to?: string | null;
}

export interface ListCashShiftsInput extends ListCashShiftsFilters {
  storeId: string;
  page: number;
  pageSize: number;
}

/** What `listCashShiftsData` filters by, the days already turned into instants. */
export interface ListCashShiftsDataQuery {
  storeId: string;
  /** Matched (case-insensitive) against the register and branch names; `null` = no search. */
  search: string | null;
  /** With `search`: the cashiers whose name matches it, so their shifts are found too. */
  searchCashierUserIds: string[];
  branchId: string | null;
  registerId: string | null;
  cashierUserId: string | null;
  closedFrom: Date | null;
  closedTo: Date | null;
  skip: number;
  take: number;
}

/** One closed shift of the history (spec §6.3), with its three numbers. */
export interface CashShiftHistoryRow {
  id: string;
  registerName: string;
  branchName: string;
  cashierName: string | null;
  openedAt: Date;
  /** Null while the shift is still open. */
  closedAt: Date | null;
  /** The shift has not been closed yet. Optional so hand-built rows keep compiling; absent = no. */
  isOpen?: boolean;
  /**
   * Stage 19 (review 2, finding 2): a closed "choque sin conexión"
   * (`CONFLICT`). Optional so hand-built rows keep compiling; absent = no.
   */
  isConflict?: boolean;
  closeKind: CashShiftCloseKind | null;
  closingExpectedCash: number | null;
  difference: ExplainedDifference;
  hasCorrection: boolean;
}

export interface CashShiftHistoryPage {
  rows: CashShiftHistoryRow[];
  total: number;
}

/** Someone who opened a shift at the store, for the history's cashier filter. */
export interface CashShiftCashierOption {
  userId: string;
  name: string | null;
}

/** A between-shifts movement ("Retirar efectivo" / "Aportar efectivo" on the free register, spec §4.17). */
export interface CashShiftBetweenMovementRow {
  id: string;
  type: CashMovementType;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  createdAt: Date;
  createdByName: string | null;
}

export interface CashShiftAdjustmentDetailRow {
  id: string;
  groupId: string;
  kind: CashShiftAdjustmentKind;
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  amount: number;
  orderId: string | null;
  orderSaleNumber: number | null;
  /**
   * Stage 19: the movement the adjustment is about (a voided movement, or a
   * late offline movement: `LATE_OFFLINE_SALE` with a movement). Optional so
   * hand-built rows keep compiling; absent = none.
   */
  cashMovementId?: string | null;
  reason: string | null;
  /** null: Mercado Pago / the system, or an anonymized user. */
  actorName: string | null;
  createdAt: Date;
}

export interface CashShiftCorrectionDetailRow {
  id: string;
  previousCountedCash: number | null;
  correctedCountedCash: number;
  reason: string;
  correctedByName: string | null;
  createdAt: Date;
}

export interface CashShiftPaymentDetailRow {
  id: string;
  orderId: string;
  orderSaleNumber: number;
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  amount: number;
  status: OrderPaymentTxnStatus;
  paidAt: Date | null;
}

/** Everything the shift detail shows (spec §6.3), read by `getCashShiftDetailData`. */
export interface CashShiftDetail {
  shiftId: string;
  status: 'OPEN' | 'CLOSED' | 'CONFLICT';
  registerName: string;
  branchName: string;
  openedByUserId: string;
  cashierName: string | null;
  openedAt: Date;
  openingExpectedCash: number;
  openingCountedCash: number;
  openingDifferenceReason: string | null;
  closedAt: Date | null;
  closedByUserId: string | null;
  closedByName: string | null;
  closeKind: CashShiftCloseKind | null;
  closingExpectedCash: number | null;
  closingCountedCash: number | null;
  closingDifferenceReason: string | null;
  closingWithdrawal: number | null;
  leftInRegister: number | null;
  /** Blind close: the first count; shown next to the final one only when it differs (hallazgo 15). */
  revealedCountedCash: number | null;
  /** Frozen at the close (CASH first); empty while the shift is open. */
  methodTotals: CashShiftReceiptMethodLine[];
  movements: CashShiftMovementRow[];
  betweenShiftMovements: CashShiftBetweenMovementRow[];
  adjustments: CashShiftAdjustmentDetailRow[];
  /** Oldest first: the last one is the count in force. */
  corrections: CashShiftCorrectionDetailRow[];
  payments: CashShiftPaymentDetailRow[];
  difference: ExplainedDifference;
}

export interface CashShiftDetailPageProps {
  params: Promise<{ subdomain: string; shiftId: string; locale: string }>;
}

export interface CashShiftDetailProps {
  detail: CashShiftDetail;
  subdomain: string;
  /** Supervisor (or the owner): "Corregir conteo" on a closed shift. */
  canSupervise: boolean;
}

export interface CorrectCountDialogProps {
  shiftId: string;
  /** The count in force (latest correction or the close's); null: closed without a count. */
  currentCountedCash: number | null;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

export interface CorrectCountFormValues {
  correctedCountedCash: number | null;
  reason: string;
}

/** An open shift past `STALE_CASH_SHIFT_AFTER_MS` (spec §4.13, S11), for the card of the cash-registers screen. */
export interface StaleCashShiftRow {
  id: string;
  registerName: string;
  branchName: string;
  cashierName: string | null;
  openedAt: Date;
}

export interface StaleShiftsCardProps {
  shifts: StaleCashShiftRow[];
  subdomain: string;
  /** Opens the close dialog for that shift (the card lists shifts only to supervisors). */
  onCloseShift: (shiftId: string) => void;
}

/** Stage 19: the unclosed `CONFLICT` shifts card, same shape as the stale one. */
export type ConflictShiftsCardProps = StaleShiftsCardProps;

export interface CashShiftsHistoryProps {
  storeId: string;
  subdomain: string;
  branches: CashRegistersScreenBranch[];
  registers: CashRegisterScreenRow[];
  cashiers: CashShiftCashierOption[];
  /** The notice above the toolbar (`buildCashShiftsBanner`, already rendered). */
  banner?: ReactNode;
}

export interface CashShiftsHistorySkeletonProps {
  /** Draw the filter row too (the route's loading state); off on the history's own first read. */
  toolbar?: boolean;
  pageSize?: number;
}

export interface CashShiftHistoryRowProps {
  row: CashShiftHistoryRow;
  subdomain: string;
}

/**
 * Where the close dialog reads the shift it closes (stage 13). The POS
 * provides `PosCashShiftContext` (the viewer's own shift); the cash-registers
 * screen provides `CloseCashShiftSourceContext` with someone else's shift,
 * read by id. Same shape as what the POS context exposes, so the dialog and
 * its hook don't care which one it is.
 */
export interface CloseCashShiftSource {
  data: GetMyCashShiftResult | null;
  shift: VisibleCashShiftSummary | null;
  refresh: () => Promise<GetMyCashShiftResult | null>;
  /**
   * Stage 19: the POS's own shift. Only there a close can go without
   * connection (the queue is uploaded by the POS); `setLocalShift(null)`
   * drops the shift from the device once its close is queued.
   */
  isPos?: boolean;
  setLocalShift?: (shift: VisibleCashShiftSummary | null) => void;
}

export type ForeignCashShiftForCloseStatus = 'loading' | 'ready' | 'error';

export interface UseForeignCashShiftForCloseResult extends CloseCashShiftSource {
  status: ForeignCashShiftForCloseStatus;
  /** The server's message of the last failed load (a translation key), for the toast; null when unknown. */
  errorMessage: string | null;
}

export interface CloseForeignCashShiftDialogProps {
  shiftId: string;
  storeId: string;
  subdomain: string;
  onOpenChange: (open: boolean) => void;
}

// --- Stage 15: alerts and the closing receipt by mail (spec §4.13) ---

/** `payload.kind` of a `CASH_REGISTER_ALERT` notification. */
export type CashAlertKind =
  | 'CLOSE_DIFFERENCE'
  | 'OPENING_DIFFERENCE'
  | 'LATE_ADJUSTMENT'
  | 'LARGE_EXPENSE'
  | 'STALE_SHIFT'
  | 'SHIFT_AUTO_CLOSED'
  | 'COUNT_CORRECTED'
  | 'SUPPLIER_PAYMENT_DIFFERENCE'
  | 'MOVEMENTS_AFTER_REVEAL'
  | 'OFFLINE_OPEN_CONFLICT';

/** What an alert is about: a shift (its register comes with it) or, for "Retirar efectivo", just a register. */
export interface CashAlertTarget {
  shiftId?: string;
  registerId?: string;
}

/** What the text of an alert needs, read once by `getCashAlertContextData`. */
export interface CashAlertContext {
  storeName: string;
  subdomain: string;
  settings: StoreCashSettingsRow;
  registerId: string;
  registerName: string;
  branchName: string;
  /** The shift's cashier; null for an alert about a register alone. */
  cashierUserId: string | null;
  cashierName: string | null;
  /** Cashier of the shift before this one on the register ("pase de caja"); null at the first opening. */
  previousCashierUserId: string | null;
  /** The previous cashier is the owner or an active supervisor: they already get the supervisors' alert. */
  previousCashierIsSupervisor: boolean;
}

/** Owner or active supervisor with a mailbox, for the closing receipt. */
export interface CashAlertEmailRecipient {
  userId: string;
  email: string;
  name: string;
}

/** An open shift past the stale threshold whose alert has not been claimed yet. */
export interface StaleCashShiftCandidate {
  id: string;
  storeId: string;
}

export interface NotifyStaleCashShiftsInput {
  /** `Date.now()` of the run; a parameter so a test can move it forward. */
  now: number;
  /** Open for longer than this = stale (`STALE_CASH_SHIFT_AFTER_MS` in production). */
  staleAfterMs: number;
}

export interface NotifyStaleCashShiftsResult {
  /** Shifts past the threshold that had no alert yet. */
  checked: number;
  /** Alerts claimed (and sent) by this run. */
  alerted: number;
}

export interface StaleShiftsHomeCardProps {
  shifts: StaleCashShiftRow[];
  storeId: string;
  subdomain: string;
}

// --- Stage 17: the balance (spec §4.14) ---

/**
 * The balance's filters, validated: the first and last Argentine day
 * (`YYYY-MM-DD`, both included) and the optional branch, register and cashier.
 */
export interface BalanceFilters {
  from: string;
  to: string;
  branchId: string | null;
  registerId: string | null;
  cashierUserId: string | null;
  /** The asked period was longer than `BALANCE_MAX_RANGE_DAYS`: `from` was moved forward */
  rangeCapped: boolean;
}

/** What every balance data function reads: the filters with the days turned into instants. */
export interface BalanceDataQuery {
  storeId: string;
  /** 00:00:00.000 of the first Argentine day */
  from: Date;
  /** 23:59:59.999 of the last Argentine day */
  to: Date;
  branchId: string | null;
  registerId: string | null;
  cashierUserId: string | null;
}

/** Where a captured payment came in (spec §4.14): a shift, no shift, or an online payment through Mercado Pago. */
export type BalancePaymentGroup = 'REGISTER' | 'NO_REGISTER' | 'ONLINE';

/** One captured payment of the period, as `summarizeBalanceFlow` needs it. */
export interface BalancePaymentRow {
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  amount: number;
  paidAt: Date;
  cashShiftId: string | null;
  hasMpPaymentId: boolean;
  channel: OrderChannel;
}

/** Where a refund's money went out (spec §4.14): the drawer, outside it, Mercado Pago, or unknown (old or "Sin cajas" refunds). */
export type BalanceRefundMedium = 'DRAWER' | 'OUTSIDE' | 'MERCADOPAGO' | 'UNKNOWN';

/** One succeeded refund of the period. */
export interface BalanceRefundRow {
  amount: number;
  cashSource: RefundCashSource | null;
  /** It went back through Mercado Pago (it has an MP refund id, or its payment is a verified MP payment) */
  isMercadoPago: boolean;
}

/** One movement of the period that was not voided. `shiftId` null: "Retirar efectivo" / "Aportar efectivo" (§4.17). */
export interface BalanceMovementRow {
  type: CashMovementType;
  category: CashMovementCategory;
  amount: number;
  registerId: string;
  shiftId: string | null;
  /** Who opened the movement's shift; null for a between-shifts movement */
  cashierUserId: string | null;
}

/** One shift closed in the period, with what its three numbers need (`computeExplainedDifference`). */
export interface BalanceShiftDifferenceRow {
  shiftId: string;
  closedAt: Date;
  branchId: string;
  branchName: string;
  registerId: string;
  registerName: string;
  cashierUserId: string;
  cashierName: string | null;
  closingExpectedCash: number | null;
  closingCountedCash: number | null;
  /** The latest count correction, if any */
  correctedCountedCash: number | null;
  correctionsCount: number;
  adjustments: { method: OrderPaymentMethod; amount: number }[];
}

/** One off-drawer expense of the period that was not voided (stage 18 writes them). */
export interface BalanceStoreExpenseRow {
  category: CashMovementCategory;
  amount: number;
}

/**
 * The sales side of the "resultado" (S10): the completed orders created in the
 * period, their refunds, and the cost of what was sold minus what went back to stock.
 */
export interface BalanceSalesAndCosts {
  /** Σ order total */
  salesGross: number;
  /** Σ order tax */
  salesTax: number;
  /** Σ succeeded refunds of those orders */
  refundsGross: number;
  /** The tax part of those refunds, proportional to each order's tax */
  refundsTax: number;
  /** Σ quantity × cost snapshot of the sold lines */
  soldCost: number;
  /** Σ quantity × cost snapshot of the refunded units sent back to stock */
  restockedCost: number;
  /** Some sold line had no real cost (estimated from the price, or none at all) */
  hasEstimatedCosts: boolean;
}

/** A register of the store for the balance's filter, archived ones included (they have history). */
export interface BalanceRegisterOption {
  id: string;
  name: string;
  branchId: string;
  archived: boolean;
}

/** Collected per method and group. */
export interface BalanceCollectedLine {
  group: BalancePaymentGroup;
  method: OrderPaymentMethod;
  customKey: string | null;
  methodLabel: string | null;
  amount: number;
  count: number;
}

/** Collected on one Argentine day, per group. */
export interface BalanceCollectedDay {
  day: string;
  register: number;
  noRegister: number;
  online: number;
  total: number;
}

export interface BalanceRefundLine {
  medium: BalanceRefundMedium;
  amount: number;
  count: number;
}

export interface BalanceMovementLine {
  type: CashMovementType;
  category: CashMovementCategory;
  /** "Retirar efectivo" / "Aportar efectivo" on a free register */
  betweenShifts: boolean;
  amount: number;
  count: number;
}

/** The differences of the shifts closed on one Argentine day, branch, register and cashier. */
export interface BalanceDifferenceLine {
  day: string;
  branchName: string;
  registerName: string;
  cashierName: string | null;
  shiftsCount: number;
  /** Shifts closed without a count and never corrected: they add no difference */
  uncountedShifts: number;
  closingDifference: number;
  adjustmentsTotal: number;
  explainedDifference: number;
  correctionsCount: number;
}

export interface BalanceStoreExpenseLine {
  category: CashMovementCategory;
  amount: number;
  count: number;
}

/** The "Flujo de caja" view (spec §4.14). */
export interface BalanceFlow {
  collected: BalanceCollectedLine[];
  collectedTotals: Record<BalancePaymentGroup, number>;
  collectedTotal: number;
  collectedByDay: BalanceCollectedDay[];
  refunds: BalanceRefundLine[];
  refundsTotal: number;
  movements: BalanceMovementLine[];
  differences: BalanceDifferenceLine[];
  storeExpenses: BalanceStoreExpenseLine[];
  storeExpensesTotal: number;
}

export interface BalanceFlowInput {
  payments: BalancePaymentRow[];
  refunds: BalanceRefundRow[];
  /** Every movement of the branch filter; the register and cashier filters are applied here */
  movements: BalanceMovementRow[];
  shifts: BalanceShiftDifferenceRow[];
  storeExpenses: BalanceStoreExpenseRow[];
  registerId: string | null;
  cashierUserId: string | null;
}

/** Where an expense left from: a shift's drawer, a free register (§4.17) or outside any drawer (§4.15). */
export type BalanceExpenseSource = 'DRAWER' | 'BETWEEN_SHIFTS' | 'OUTSIDE';

/** One line of the discriminated "resultado" (P4 (a)); `amount` is signed (sales +, the rest −). */
export type BalanceResultLine =
  | { kind: 'NET_SALES' | 'REFUNDS' | 'COST_OF_GOODS'; amount: number }
  | { kind: 'EXPENSE'; category: CashMovementCategory; source: 'DRAWER' | 'OUTSIDE'; amount: number };

/** One line of "Información (no resta)": supplier payments and withdrawals (P4 (a)). */
export interface BalanceInfoLine {
  category: CashMovementCategory;
  source: BalanceExpenseSource;
  treatment: 'INFO_ALREADY_IN_COST' | 'INFO_CASH_OUT';
  amount: number;
}

export interface BalanceResult {
  /** "con costos y gastos" (true) or "sin" (false) */
  withCosts: boolean;
  lines: BalanceResultLine[];
  total: number;
  info: BalanceInfoLine[];
  /** Only with costs: some sold line has an estimated or missing cost */
  hasEstimatedCosts: boolean;
}

export interface BalanceResultInput {
  salesAndCosts: BalanceSalesAndCosts;
  /** Every movement of the branch filter (the register and cashier filters don't apply to the result) */
  movements: BalanceMovementRow[];
  storeExpenses: BalanceStoreExpenseRow[];
}

/** Everything the balance page shows and exports. */
export interface BalanceReport {
  filters: BalanceFilters;
  flow: BalanceFlow;
  resultWithCosts: BalanceResult;
  resultWithoutCosts: BalanceResult;
  /** A register or cashier filter is on: the result ignores it and says so */
  hasCashScope: boolean;
  /** Nothing at all in the period */
  isEmpty: boolean;
  /**
   * Stage 18: every off-drawer expense of the period and branch filter, one by
   * one and voided ones included, for the list with the photo and "Anular".
   * The totals above only count the ones not voided.
   */
  storeExpenseItems: BalanceStoreExpenseItem[];
}

export type BalanceView = 'flow' | 'result';

export interface BalancePageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export interface BalanceFilterOptions {
  branches: { id: string; name: string }[];
  registers: BalanceRegisterOption[];
  cashiers: CashShiftCashierOption[];
}

export interface BalancePageContentProps extends BalanceFilterOptions {
  report: BalanceReport;
  subdomain: string;
  /** Stage 18: the new-expense dialog's action and the receipt photo's folder (`entityId`) */
  storeId: string;
}

export interface BalanceFiltersBarProps extends BalanceFilterOptions {
  filters: BalanceFilters;
}

export interface BalanceFlowViewProps {
  flow: BalanceFlow;
  hasCashScope: boolean;
}

export interface BalanceResultViewProps {
  result: BalanceResult;
  hasCashScope: boolean;
}

export interface BalanceDifferencesTableProps {
  lines: BalanceDifferenceLine[];
}

export interface BalanceLineProps {
  label: React.ReactNode;
  value: React.ReactNode;
  /** A smaller line under the label (a count, why it doesn't subtract) */
  note?: React.ReactNode;
  /** A subtotal or total */
  strong?: boolean;
  className?: string;
}

export interface BalanceCsvExportButtonProps extends BalanceFilterOptions {
  report: BalanceReport;
  result: BalanceResult;
  subdomain: string;
}

/** The name of each kind of balance line, translated (`useBalanceLabels`): shared by the screen and the CSV. */
export interface BalanceLabelFunctions {
  groupName: (group: BalancePaymentGroup) => string;
  methodName: (line: BalanceCollectedLine) => string;
  mediumName: (medium: BalanceRefundMedium) => string;
  movementTypeName: (type: CashMovementType) => string;
  movementName: (line: BalanceMovementLine) => string;
  categoryName: (category: CashMovementCategory) => string;
  cashierName: (name: string | null) => string;
  resultLineName: (line: BalanceResultLine) => string;
  infoLineName: (line: BalanceInfoLine) => string;
  infoNote: (line: BalanceInfoLine) => string;
}

/** The texts `buildBalanceCsv` writes, already translated by the caller (the util stays pure). */
export interface BalanceCsvLabels extends BalanceLabelFunctions {
  title: string;
  period: string;
  /** One line per active filter (branch, register, cashier), with its name */
  filters: { label: string; name: string }[];
  /** The result's notes, written under its total when they apply (as on screen) */
  notes: {
    estimatedCosts: string;
    scopeIgnored: string;
    basis: string;
    mpFees: string;
  };
  sections: {
    collected: string;
    collectedByDay: string;
    refunds: string;
    movements: string;
    differences: string;
    storeExpenses: string;
    result: string;
    info: string;
  };
  columns: {
    group: string;
    method: string;
    amount: string;
    count: string;
    day: string;
    total: string;
    medium: string;
    type: string;
    category: string;
    branch: string;
    register: string;
    cashier: string;
    shifts: string;
    closingDifference: string;
    adjustments: string;
    explainedDifference: string;
    corrections: string;
    concept: string;
    note: string;
  };
  total: string;
}

// --- Stage 18: off-drawer expenses (spec §4.15) ---

/** `createStoreExpenseService`'s input, already validated (`createStoreExpenseSchema`). */
export interface CreateStoreExpenseInput {
  storeId: string;
  /** null: the whole store */
  branchId: string | null;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  description: string | null;
  receiptUrl: string | null;
  /** The Argentine day it counts in, `YYYY-MM-DD` */
  spentAt: string;
}

/** What `createStoreExpenseData` writes; the caller already holds the locks. */
export interface CreateStoreExpenseDataInput extends Omit<CreateStoreExpenseInput, 'spentAt'> {
  /** The first instant of the Argentine day */
  spentAt: Date;
  createdByUserId: string;
}

export interface VoidStoreExpenseInput {
  expenseId: string;
  storeId: string;
  reason: string;
}

/** One off-drawer expense, amounts as numbers. */
export interface StoreExpenseRow {
  id: string;
  storeId: string;
  branchId: string | null;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  description: string | null;
  receiptUrl: string | null;
  spentAt: Date;
  createdByUserId: string;
  voidedAt: Date | null;
  voidedByUserId: string | null;
  voidReason: string | null;
  createdAt: Date;
}

/** One off-drawer expense of the balance's list (stage 18), voided ones included. */
export interface BalanceStoreExpenseItem {
  id: string;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  description: string | null;
  receiptUrl: string | null;
  /** The Argentine day it counts in, `YYYY-MM-DD` */
  spentDay: string;
  branchId: string | null;
  /** null: the whole store */
  branchName: string | null;
  voidedAt: Date | null;
  voidReason: string | null;
}

export interface StoreExpenseDialogProps {
  storeId: string;
  /** The store's active branches; the dialog adds "Toda la tienda" */
  branches: { id: string; name: string }[];
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

export interface StoreExpenseFormValues {
  /** A branch id, or `STORE_EXPENSE_WHOLE_STORE_VALUE` */
  branchId: string;
  category: string;
  amount: number | null;
  spentAt: string;
  reason: string;
  description: string;
  /** The `MediaField` value: at most one photo */
  receipt: MediaItem[];
}

export interface StoreExpenseListProps {
  items: BalanceStoreExpenseItem[];
  onVoid: (item: BalanceStoreExpenseItem) => void;
}

export interface VoidStoreExpenseDialogProps {
  expense: BalanceStoreExpenseItem;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

export interface VoidStoreExpenseFormValues {
  reason: string;
}

// --- Stage 19: shifts without connection (spec §4.16) ---

/**
 * Which shift a queued close or movement is about: the server id when the
 * device knew it, or the `clientReferenceId` of a shift the device opened
 * without connection (the server translates it).
 */
export interface OfflineCashShiftRef {
  shiftId: string | null;
  clientReferenceId: string | null;
}

/** A shift opened without connection, waiting in the POS queue. */
export interface OfflineCashShiftOpenOperation {
  kind: 'open';
  storeId: string;
  branchId: string;
  registerId: string;
  /** For the queue panel and the device-local shift; never trusted by the server. */
  registerName: string;
  branchName: string;
  countedCash: number;
  differenceReason?: string;
  /** Idempotency key of the opening (`CashShift.clientReferenceId`, unique per store). */
  clientReferenceId: string;
  /** Device time of the opening (ISO). */
  occurredAt: string;
}

/** A close made without connection (no reveal, no expected on screen). */
export interface OfflineCashShiftCloseOperation {
  kind: 'close';
  storeId: string;
  shift: OfflineCashShiftRef;
  countedCash: number;
  declared?: CloseCashShiftDeclaredLine[];
  differenceReason?: string;
  withdrawal: number;
  /** Device time of the close (ISO). */
  occurredAt: string;
}

/** A movement recorded without connection. */
export interface OfflineCashMovementOperation {
  kind: 'movement';
  storeId: string;
  shift: OfflineCashShiftRef;
  type: CashMovementType;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  supplierName?: string;
  /** Device time of the movement (ISO); with the shift, the cashier, type, category and amount it makes a retry idempotent. */
  occurredAt: string;
}

export type OfflineCashShiftOperation =
  | OfflineCashShiftOpenOperation
  | OfflineCashShiftCloseOperation
  | OfflineCashMovementOperation;

/**
 * Stage 19 correction (review 2, finding 3): a close of this user still in
 * the store's queue, for the open dialog (`getQueuedCashShiftCloseState`).
 */
export type QueuedCashShiftCloseState = 'none' | 'pending' | 'review';

/**
 * What the server did with a queued shift operation. `applied: false` = it
 * does not apply and the queue drops it without an error: the store is in
 * "Sin cajas", or the shift it refers to was never recorded (spec §4.16).
 */
export interface OfflineCashShiftOperationResult {
  applied: boolean;
  shiftId: string | null;
  /** The shift is a "choque sin conexión" (`CONFLICT`, P2 (a)). */
  conflict: boolean;
  /**
   * Stage 19 correction (a close only): the shift had already been closed by
   * someone else (a supervisor from the cash-registers screen, or the
   * automatic close), so this close wrote nothing. The POS tells the cashier
   * which count was not recorded instead of dropping it in silence: the
   * close stays in the queue in review until the cashier removes it (review
   * 2, finding 4, option (b)).
   */
  closedElsewhere?: boolean;
}

/** A shift's times and who closed it, read under the lock the caller holds (stage 19 correction). */
export interface CashShiftCloseInfo {
  openedAt: Date;
  closedAt: Date | null;
  closedByUserId: string | null;
}

/**
 * How a close leaves a still-open shift (stage 19 correction,
 * `getCashShiftCloseOutcome`): a `CONFLICT` keeps its status and never had
 * the register, so its close does not set the register's `lastClosedCash`.
 */
export interface CashShiftCloseOutcome {
  status: CashShiftStatus;
  isConflict: boolean;
  setsRegisterLastClosedCash: boolean;
}

/** A still-open shift locked for its close: `closedAt` is read for a `CONFLICT` one (`lockCashShiftToCloseData`). */
export type LockedCashShiftToClose = LockedCashShiftForClose & { closedAt?: Date | null };

/** A shift found by its `clientReferenceId` (`findCashShiftByClientReferenceData`). */
export interface CashShiftByClientReference {
  id: string;
  storeId: string;
  branchId: string;
  registerId: string;
  status: 'OPEN' | 'CLOSED' | 'CONFLICT';
  closedAt: Date | null;
}

/** The offline open's own extra inputs: the device time and the mandatory reference. */
export interface OpenOfflineCashShiftInput extends Omit<OpenCashShiftInput, 'clientReferenceId'> {
  clientReferenceId: string;
  openedAt: Date;
}

export interface CloseOfflineCashShiftInput {
  storeId: string;
  shiftId: string;
  registerId: string;
  countedCash: number;
  declared?: CloseCashShiftDeclaredLine[];
  differenceReason?: string;
  withdrawal: number;
  closedAt: Date;
}

export interface CreateOfflineCashMovementInput {
  storeId: string;
  shiftId: string;
  type: CashMovementType;
  category: CashMovementCategory;
  amount: number;
  reason: string;
  supplierName?: string;
  createdAt: Date;
}

/** An offline-opening conflict (spec §4.16, P2 (a)): the owner and supervisors get `OFFLINE_OPEN_CONFLICT`. */
export interface CashOfflineOpenConflictEvent {
  kind: 'OFFLINE_OPEN_CONFLICT';
  storeId: string;
  actorUserId: string;
  shiftId: string;
}

/** What the POS keeps on the device per store and user (stage 19, Horacio's decision 1). */
export interface PosCashShiftDeviceRecord {
  savedAt: string;
  data: GetMyCashShiftResult;
}
